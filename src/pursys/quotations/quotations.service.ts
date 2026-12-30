import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Quotation, QuotationStatus } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { ApproveQuotationDto } from './dto/approve-quotation.dto';
import { RejectQuotationDto } from './dto/reject-quotation.dto';
import { QuotationQueryDto } from './dto/quotation-query.dto';
import { QuotationsRepository } from './quotations.repository';
import { ProductPricesRepository } from './product-prices.repository';
import { PricingSyncResult, PricingSyncService } from './pricing-sync.service';

@Injectable()
export class QuotationsService {
    private readonly logger = new Logger(QuotationsService.name);

    constructor(
        private readonly quotationsRepo: QuotationsRepository,
        private readonly productPricesRepo: ProductPricesRepository,
        private readonly pricingSyncService: PricingSyncService,
    ) {}

    private getTodayIso(): string {
        return new Date().toISOString().slice(0, 10);
    }

    private assertValidDateRange(validFrom: string, validTo: string): void {
        if (validFrom > validTo) {
            throw new BadRequestException(
                `VALID_FROM (${validFrom}) must be less than or equal to VALID_TO (${validTo})`,
            );
        }
    }

    @Cron(CronExpression.EVERY_DAY_AT_1AM)
    async expirePastDue(todayIso = this.getTodayIso()): Promise<{
        expiredQuotations: number;
        deactivatedPrices: number;
    }> {
        const expiredQuotations = await this.quotationsRepo.expirePastDueQuotations(todayIso);
        const deactivatedPrices = await this.productPricesRepo.deactivateExpiredPrices(todayIso);
        if (expiredQuotations > 0 || deactivatedPrices > 0) {
            this.logger.log(
                `Expired ${expiredQuotations} quotation(s) and deactivated ${deactivatedPrices} price record(s) as of ${todayIso}`,
            );
        }
        return { expiredQuotations, deactivatedPrices };
    }

    async findAll(query: QuotationQueryDto = {}): Promise<Quotation[]> {
        await this.expirePastDue();
        return this.quotationsRepo.search(query);
    }

    async findOne(id: number): Promise<Quotation> {
        await this.expirePastDue();
        const quotation = await this.quotationsRepo.findById(id);
        if (!quotation) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        return quotation;
    }

    async create(dto: CreateQuotationDto): Promise<Quotation> {
        const quotationNo = dto.QUOTATION_NO.trim();
        const vendorCode = dto.VENDOR_CODE.trim();
        this.assertValidDateRange(dto.VALID_FROM, dto.VALID_TO);

        const existing = await this.quotationsRepo.findByNoAndVendor(quotationNo, vendorCode);
        if (existing) {
            throw new ConflictException(
                `Quotation '${quotationNo}' for vendor '${vendorCode}' already exists`,
            );
        }

        const savedHeader = await this.quotationsRepo.saveQuotation({
            QUOTATION_NO: quotationNo,
            VENDOR_CODE: vendorCode,
            VENDOR_NAME: dto.VENDOR_NAME?.trim() || null,
            QUOTATION_DATE: dto.QUOTATION_DATE,
            VALID_FROM: dto.VALID_FROM,
            VALID_TO: dto.VALID_TO,
            STATUS: QuotationStatus.DRAFT,
            DOCUMENT_URL: dto.DOCUMENT_URL?.trim() || null,
            REMARKS: dto.REMARKS ?? null,
            CREATED_BY: dto.CREATED_BY?.trim() || null,
            DEPT_CODE: dto.DEPT_CODE?.trim() || null,
        });

        if (dto.items && dto.items.length > 0) {
            await this.quotationsRepo.replaceItems(
                savedHeader.ID,
                dto.items.map((item) => ({
                    PRODUCT_ID: item.PRODUCT_ID,
                    VENDOR_CODE: item.VENDOR_CODE?.trim() || vendorCode,
                    VENDOR_NAME:
                        item.VENDOR_NAME?.trim() ||
                        (item.VENDOR_CODE?.trim() && item.VENDOR_CODE.trim() !== vendorCode
                            ? null
                            : dto.VENDOR_NAME?.trim() || null),
                    UNIT_CODE: item.UNIT_CODE.trim(),
                    UNIT_PRICE: item.UNIT_PRICE,
                    CURRENCY_CODE: item.CURRENCY_CODE?.trim() || 'Bt.',
                    MIN_QUANTITY: item.MIN_QUANTITY ?? 1,
                    LEAD_TIME_DAYS: item.LEAD_TIME_DAYS ?? 0,
                    REMARKS: item.REMARKS ?? null,
                })),
            );
        }

        return (await this.quotationsRepo.findById(savedHeader.ID)) ?? savedHeader;
    }

    async update(id: number, dto: UpdateQuotationDto): Promise<Quotation> {
        const existing = await this.quotationsRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        if (existing.STATUS !== QuotationStatus.DRAFT) {
            throw new BadRequestException(
                `Only DRAFT quotations can be updated (current status: ${existing.STATUS})`,
            );
        }

        const nextNo = dto.QUOTATION_NO !== undefined ? dto.QUOTATION_NO.trim() : existing.QUOTATION_NO;
        const nextVendor = dto.VENDOR_CODE !== undefined ? dto.VENDOR_CODE.trim() : existing.VENDOR_CODE;
        const nextValidFrom = dto.VALID_FROM ?? existing.VALID_FROM;
        const nextValidTo = dto.VALID_TO ?? existing.VALID_TO;

        this.assertValidDateRange(nextValidFrom, nextValidTo);

        if (nextNo !== existing.QUOTATION_NO || nextVendor !== existing.VENDOR_CODE) {
            const duplicate = await this.quotationsRepo.findByNoAndVendor(nextNo, nextVendor);
            if (duplicate && duplicate.ID !== id) {
                throw new ConflictException(
                    `Quotation '${nextNo}' for vendor '${nextVendor}' already exists`,
                );
            }
        }

        existing.QUOTATION_NO = nextNo;
        existing.VENDOR_CODE = nextVendor;
        if (dto.VENDOR_NAME !== undefined) existing.VENDOR_NAME = dto.VENDOR_NAME?.trim() || null;
        if (dto.QUOTATION_DATE !== undefined) existing.QUOTATION_DATE = dto.QUOTATION_DATE;
        existing.VALID_FROM = nextValidFrom;
        existing.VALID_TO = nextValidTo;
        if (dto.DOCUMENT_URL !== undefined) existing.DOCUMENT_URL = dto.DOCUMENT_URL?.trim() || null;
        if (dto.REMARKS !== undefined) existing.REMARKS = dto.REMARKS ?? null;

        await this.quotationsRepo.saveQuotation(existing);

        if (dto.items !== undefined) {
            await this.quotationsRepo.replaceItems(
                id,
                dto.items.map((item) => ({
                    PRODUCT_ID: item.PRODUCT_ID,
                    VENDOR_CODE: item.VENDOR_CODE?.trim() || nextVendor,
                    VENDOR_NAME:
                        item.VENDOR_NAME?.trim() ||
                        (item.VENDOR_CODE?.trim() && item.VENDOR_CODE.trim() !== nextVendor
                            ? null
                            : existing.VENDOR_NAME || null),
                    UNIT_CODE: item.UNIT_CODE.trim(),
                    UNIT_PRICE: item.UNIT_PRICE,
                    CURRENCY_CODE: item.CURRENCY_CODE?.trim() || 'Bt.',
                    MIN_QUANTITY: item.MIN_QUANTITY ?? 1,
                    LEAD_TIME_DAYS: item.LEAD_TIME_DAYS ?? 0,
                    REMARKS: item.REMARKS ?? null,
                })),
            );
        }

        return (await this.quotationsRepo.findById(id)) ?? existing;
    }

    async remove(
        id: number,
        requestedBy?: string,
    ): Promise<{ deleted: true; id: number }> {
        const existing = await this.quotationsRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        if (existing.STATUS !== QuotationStatus.DRAFT) {
            throw new BadRequestException(
                `Only DRAFT quotations can be deleted (current status: ${existing.STATUS})`,
            );
        }
        const requester = requestedBy?.trim();
        if (
            requester &&
            existing.CREATED_BY &&
            existing.CREATED_BY.trim() !== requester
        ) {
            throw new ForbiddenException(
                'Only the creator of this DRAFT quotation can delete it',
            );
        }
        await this.quotationsRepo.deleteQuotation(id);
        return { deleted: true, id };
    }

    async submit(id: number): Promise<Quotation> {
        const existing = await this.quotationsRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        if (existing.STATUS !== QuotationStatus.DRAFT) {
            throw new BadRequestException(
                `Only DRAFT quotations can be submitted (current status: ${existing.STATUS})`,
            );
        }
        if (!existing.items || existing.items.length === 0) {
            throw new BadRequestException(
                `Cannot submit Quotation #${id} without at least one line item`,
            );
        }

        existing.STATUS = QuotationStatus.PENDING;
        await this.quotationsRepo.saveQuotation(existing);
        return (await this.quotationsRepo.findById(id)) ?? existing;
    }

    async approve(
        id: number,
        dto: ApproveQuotationDto,
    ): Promise<{ quotation: Quotation; pricingSync: PricingSyncResult }> {
        const existing = await this.quotationsRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        if (existing.STATUS !== QuotationStatus.PENDING) {
            throw new BadRequestException(
                `Only PENDING quotations can be approved (current status: ${existing.STATUS})`,
            );
        }

        existing.STATUS = QuotationStatus.APPROVED;
        existing.APPROVED_BY = dto.APPROVED_BY.trim();
        existing.APPROVED_AT = new Date();
        await this.quotationsRepo.saveQuotation(existing);

        const pricingSync = await this.pricingSyncService.syncApprovedQuotation(
            existing,
            existing.APPROVED_BY,
            dto.CHANGE_REASON,
        );

        const updated = (await this.quotationsRepo.findById(id)) ?? existing;
        return { quotation: updated, pricingSync };
    }

    async reject(id: number, dto: RejectQuotationDto): Promise<Quotation> {
        const existing = await this.quotationsRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Quotation #${id} not found`);
        }
        if (existing.STATUS !== QuotationStatus.PENDING) {
            throw new BadRequestException(
                `Only PENDING quotations can be rejected (current status: ${existing.STATUS})`,
            );
        }

        existing.STATUS = QuotationStatus.REJECTED;
        const rejectNote = `[REJECTED${dto.REJECTED_BY ? ` by ${dto.REJECTED_BY.trim()}` : ''}]: ${dto.REASON.trim()}`;
        existing.REMARKS = existing.REMARKS ? `${existing.REMARKS}\n${rejectNote}` : rejectNote;

        await this.quotationsRepo.saveQuotation(existing);
        return (await this.quotationsRepo.findById(id)) ?? existing;
    }
}
