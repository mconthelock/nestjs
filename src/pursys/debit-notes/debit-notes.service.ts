import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    PurDebitNote,
    PurDebitNoteStatus,
} from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTES.entity';
import {
    ClaimSlipRecord,
    QcClaimStatus,
    ScmClaimsClientService,
} from '../claims/scm-claims-client.service';
import { OrdersService } from '../orders/orders.service';
import {
    DebitNoteSearchFilter,
    DebitNotesRepository,
} from './debit-notes.repository';
import {
    CreateDraftFromClaimDto,
    SaveDebitNoteDto,
} from './dto/debit-note.dto';

@Injectable()
export class DebitNotesService {
    constructor(
        private readonly debitNotesRepo: DebitNotesRepository,
        private readonly scmClaimsClient: ScmClaimsClientService,
        private readonly ordersService: OrdersService,
    ) {}

    private toQty(value: number | string | null | undefined): number {
        return Number(Number(value ?? 0).toFixed(4));
    }

    private buildWfFormKey(dto: {
        wfFormKey?: string;
        nfrmno?: number;
        vorgno?: string;
        cyear?: string;
        cyear2?: string;
        nrunno?: number;
    }): string | null {
        if (dto.wfFormKey) return dto.wfFormKey;
        if (dto.nfrmno && dto.vorgno && dto.cyear && dto.cyear2 && dto.nrunno) {
            return `${dto.nfrmno}-${dto.vorgno}-${dto.cyear}-${dto.cyear2}-${dto.nrunno}`;
        }
        return null;
    }

    private generateDbnNo(dto: {
        dbnNo?: string;
        cyear?: string;
        nrunno?: number;
    }): string {
        if (dto.dbnNo) return dto.dbnNo;
        const yr = dto.cyear || String(new Date().getFullYear()).slice(-2);
        const run = dto.nrunno
            ? String(dto.nrunno).padStart(6, '0')
            : String(Date.now()).slice(-6);
        return `PUR-DBN${yr}-${run}`;
    }

    async search(filter: DebitNoteSearchFilter) {
        return this.debitNotesRepo.search(filter);
    }

    async findById(id: number) {
        const dbn = await this.debitNotesRepo.findById(id);
        if (!dbn) {
            throw new NotFoundException(`PUR Debit Note #${id} not found`);
        }
        return dbn;
    }

    async findByWfFormKey(wfFormKey: string) {
        return this.debitNotesRepo.findByWfFormKey(wfFormKey);
    }

    async findByOrdId(ordId: number) {
        return this.debitNotesRepo.findByOrdId(ordId);
    }

    async findByClaimSlipId(claimSlipId: number) {
        return this.debitNotesRepo.findByClaimSlipId(claimSlipId);
    }

    private async resolveClaimSlip(params: {
        claimSlipId?: number;
        sclNo?: string;
        mainCsId?: number;
    }): Promise<ClaimSlipRecord> {
        let claim: ClaimSlipRecord | null = null;
        const targetId = params.mainCsId ?? params.claimSlipId;
        if (targetId) {
            claim = await this.scmClaimsClient
                .getClaimDetail(targetId)
                .catch(() => null);
        } else if (params.sclNo) {
            claim = await this.scmClaimsClient
                .getClaimBySclNo(params.sclNo)
                .catch(() => null);
        }

        if (!claim) {
            throw new NotFoundException(
                'Claim Slip not found in SCM for PUR-DBN prefill',
            );
        }
        return claim;
    }

    /**
     * ดึงข้อมูล Pre-fill สำหรับสร้างฟอร์ม PUR-DBN จาก QA-SCL + ยอด PO ปัจจุบันจาก SCM
     */
    async getPrefillFromClaim(params: {
        claimSlipId?: number;
        sclNo?: string;
        mainCsId?: number;
        vatRate?: number;
    }) {
        const claim = await this.resolveClaimSlip(params);
        const orderRes = await this.ordersService
            .findOne(String(claim.ORD_ID))
            .catch(() => null);
        const order = orderRes?.data ?? orderRes;
        const poDetails: any[] = Array.isArray(order?.items)
            ? order.items
            : Array.isArray(order?.details)
              ? order.details
              : [];
        const poLineMap = new Map<number, any>(
            poDetails.map((d) => [Number(d.id ?? d.ORDD_ID), d]),
        );

        const vatRate = Number(params.vatRate ?? 0);
        const currency =
            order?.currency ||
            claim.items?.[0]?.CURRENCY ||
            'THB';

        const items = (claim.items || [])
            .filter((ci) => ci.ORDD_ID !== null)
            .map((ci) => {
                const orddId = ci.ORDD_ID as number;
                const poLine = poLineMap.get(orddId);
                const rejectQty = this.toQty(ci.REJECT_QTY);
                const replacementQty = this.toQty(ci.REPLACEMENT_RECEIVED_QTY);
                const alreadyDbnQty = this.toQty(ci.DEBIT_NOTE_QTY);
                const availableDbnQty = this.toQty(
                    Math.max(0, rejectQty - replacementQty - alreadyDbnQty),
                );
                const originalPoQty = this.toQty(
                    poLine?.quantity ??
                        poLine?.qty ??
                        poLine?.ORDD_QTY ??
                        ci.RECEIVED_QTY ??
                        rejectQty,
                );
                const unitPrice = this.toQty(
                    ci.UNIT_PRICE ??
                        poLine?.unitPrice ??
                        poLine?.price ??
                        poLine?.ORDD_PRICE ??
                        0,
                );
                const newPoQty = this.toQty(
                    Math.max(0, originalPoQty - availableDbnQty),
                );
                const lineAmount = this.toQty(availableDbnQty * unitPrice);

                return {
                    claimSlipItemId: ci.ID,
                    orddId,
                    poLineNo: ci.PO_LINE_NO ?? poLine?.lineNo ?? null,
                    itemCode: ci.ITEM_CODE,
                    itemDesc: ci.ITEM_DESC ?? poLine?.description ?? null,
                    rejectQty,
                    availableDbnQty,
                    originalPoQty,
                    dbnQty: availableDbnQty,
                    newPoQty,
                    unit: ci.UNIT ?? poLine?.unit ?? null,
                    unitPrice,
                    lineAmount,
                };
            })
            .filter((item) => item.availableDbnQty > 0);

        const subtotalAmount = this.toQty(
            items.reduce((sum, i) => sum + i.lineAmount, 0),
        );
        const vatAmount = this.toQty((subtotalAmount * vatRate) / 100);
        const totalAmount = this.toQty(subtotalAmount + vatAmount);

        return {
            claimSlipId: claim.ID,
            sclNo: claim.SCL_NO,
            mainCsId: claim.MAIN_CSID,
            claimStatus: claim.STATUS,
            ordId: claim.ORD_ID,
            poNo: claim.PO_NO,
            vendorCode: claim.VENDOR_CODE,
            invoiceNo: claim.INVOICE_NO,
            currency,
            vatRate,
            subtotalAmount,
            vatAmount,
            totalAmount,
            items,
        };
    }

    /**
     * สร้าง Draft PUR-DBN อัตโนมัติจาก QA-SCL
     */
    async createDraftFromClaim(
        dto: CreateDraftFromClaimDto,
    ): Promise<PurDebitNote> {
        const prefill = await this.getPrefillFromClaim({
            claimSlipId: dto.claimSlipId,
            sclNo: dto.sclNo,
            mainCsId: dto.mainCsId,
            vatRate: dto.vatRate,
        });

        if (
            prefill.claimStatus !== QcClaimStatus.WAITING_DEBIT_NOTE &&
            prefill.claimStatus !== QcClaimStatus.ISSUED_TO_VENDOR
        ) {
            throw new BadRequestException(
                `Cannot create Debit Note from QA-SCL '${prefill.sclNo}' in status '${prefill.claimStatus}'`,
            );
        }

        if (!prefill.items.length) {
            throw new BadRequestException(
                `QA-SCL '${prefill.sclNo}' has no remaining reject quantity available for Debit Note`,
            );
        }

        return this.saveDebitNote({
            nfrmno: dto.nfrmno ?? 29,
            vorgno: dto.vorgno ?? '090601',
            cyear: dto.cyear ?? '26',
            cyear2: dto.cyear2,
            nrunno: dto.nrunno,
            wfFormKey: dto.wfFormKey,
            claimSlipId: prefill.claimSlipId,
            sclNo: prefill.sclNo,
            mainCsId: prefill.mainCsId ?? undefined,
            ordId: prefill.ordId ?? 0,
            poNo: prefill.poNo ?? '',
            vendorCode: prefill.vendorCode ?? 'UNKNOWN',
            invoiceNo: prefill.invoiceNo ?? undefined,
            vendorCnNo: dto.vendorCnNo,
            currency: prefill.currency,
            vatRate: dto.vatRate ?? 0,
            status: PurDebitNoteStatus.DRAFT,
            reason: dto.reason,
            requesterEmpno: dto.requesterEmpno,
            items: prefill.items.map((item) => ({
                claimSlipItemId: item.claimSlipItemId,
                orddId: item.orddId,
                poLineNo: item.poLineNo ?? undefined,
                itemCode: item.itemCode,
                itemDesc: item.itemDesc ?? undefined,
                originalPoQty: item.originalPoQty,
                dbnQty: item.dbnQty,
                unit: item.unit ?? undefined,
                unitPrice: item.unitPrice,
            })),
        });
    }

    /**
     * บันทึก Draft หรือ Submit ฟอร์ม PUR-DBN พร้อม Validate DBN_QTY <= REJECT_QTY และคำนวณยอด + VAT
     */
    async saveDebitNote(dto: SaveDebitNoteDto): Promise<PurDebitNote> {
        let claim: ClaimSlipRecord | null = null;
        const targetId = dto.mainCsId ?? dto.claimSlipId;
        if (targetId) {
            claim = await this.scmClaimsClient
                .getClaimDetail(targetId)
                .catch(() => null);
        } else if (dto.sclNo) {
            claim = await this.scmClaimsClient
                .getClaimBySclNo(dto.sclNo)
                .catch(() => null);
        }

        const seenOrddIds = new Set<number>();
        const normalizedItems: Array<{
            CLAIM_SLIP_ITEM_ID: number | null;
            ORDD_ID: number;
            PO_LINE_NO: number | null;
            ITEM_CODE: string;
            ITEM_DESC: string | null;
            ORIGINAL_PO_QTY: number;
            DBN_QTY: number;
            NEW_PO_QTY: number;
            UNIT: string | null;
            UNIT_PRICE: number;
            LINE_AMOUNT: number;
        }> = [];

        for (const item of dto.items) {
            if (seenOrddIds.has(item.orddId)) {
                throw new BadRequestException(
                    `Duplicate orddId '${item.orddId}' in PUR-DBN items`,
                );
            }
            seenOrddIds.add(item.orddId);

            const dbnQty = this.toQty(item.dbnQty);
            const originalPoQty = this.toQty(item.originalPoQty);
            if (dbnQty <= 0) {
                throw new BadRequestException(
                    `Debit note quantity must be greater than 0 for item '${item.itemCode}'`,
                );
            }
            if (dbnQty > originalPoQty) {
                throw new BadRequestException(
                    `Debit note quantity (${dbnQty}) cannot exceed original PO quantity (${originalPoQty}) for item '${item.itemCode}'`,
                );
            }

            let matchedClaimItem = item.claimSlipItemId
                ? claim?.items?.find((ci) => ci.ID === item.claimSlipItemId)
                : claim?.items?.find((ci) => ci.ORDD_ID === item.orddId);

            if (matchedClaimItem) {
                const maxAllowedQty = this.toQty(
                    Math.max(
                        0,
                        Number(matchedClaimItem.REJECT_QTY || 0) -
                            Number(
                                matchedClaimItem.REPLACEMENT_RECEIVED_QTY || 0,
                            ),
                    ),
                );
                if (dbnQty > maxAllowedQty) {
                    throw new BadRequestException(
                        `Debit note quantity (${dbnQty}) cannot exceed QC reject quantity (${maxAllowedQty}) for item '${item.itemCode}'`,
                    );
                }
            }

            const unitPrice = this.toQty(
                item.unitPrice ?? matchedClaimItem?.UNIT_PRICE ?? 0,
            );
            const newPoQty = this.toQty(originalPoQty - dbnQty);
            const lineAmount = this.toQty(dbnQty * unitPrice);

            normalizedItems.push({
                CLAIM_SLIP_ITEM_ID:
                    item.claimSlipItemId ?? matchedClaimItem?.ID ?? null,
                ORDD_ID: item.orddId,
                PO_LINE_NO:
                    item.poLineNo ?? matchedClaimItem?.PO_LINE_NO ?? null,
                ITEM_CODE: item.itemCode,
                ITEM_DESC:
                    item.itemDesc ?? matchedClaimItem?.ITEM_DESC ?? null,
                ORIGINAL_PO_QTY: originalPoQty,
                DBN_QTY: dbnQty,
                NEW_PO_QTY: newPoQty,
                UNIT: item.unit ?? matchedClaimItem?.UNIT ?? null,
                UNIT_PRICE: unitPrice,
                LINE_AMOUNT: lineAmount,
            });
        }

        const vatRate = Number(Number(dto.vatRate ?? 0).toFixed(2));
        const subtotalAmount = this.toQty(
            normalizedItems.reduce((sum, i) => sum + i.LINE_AMOUNT, 0),
        );
        const vatAmount = this.toQty((subtotalAmount * vatRate) / 100);
        const totalAmount = this.toQty(subtotalAmount + vatAmount);

        const wfFormKey = this.buildWfFormKey(dto);
        let existing: PurDebitNote | null = null;
        if (dto.id) {
            existing = await this.debitNotesRepo.findById(dto.id);
        } else if (wfFormKey) {
            existing = await this.debitNotesRepo.findByWfFormKey(wfFormKey);
        } else if (dto.dbnNo) {
            existing = await this.debitNotesRepo.findByDbnNo(dto.dbnNo);
        }

        const headerPayload: Partial<PurDebitNote> = {
            ...(existing ? { ID: existing.ID } : {}),
            DBN_NO: existing?.DBN_NO || this.generateDbnNo(dto),
            NFRMNO: dto.nfrmno ?? existing?.NFRMNO ?? 29,
            VORGNO: dto.vorgno ?? existing?.VORGNO ?? '090601',
            CYEAR: dto.cyear ?? existing?.CYEAR ?? '26',
            CYEAR2: dto.cyear2 ?? existing?.CYEAR2 ?? null,
            NRUNNO: dto.nrunno ?? existing?.NRUNNO ?? null,
            WF_FORM_KEY: wfFormKey ?? existing?.WF_FORM_KEY ?? null,
            CLAIM_SLIP_ID:
                dto.claimSlipId ?? claim?.ID ?? existing?.CLAIM_SLIP_ID ?? null,
            SCL_NO: dto.sclNo,
            MAIN_CSID:
                dto.mainCsId ?? claim?.MAIN_CSID ?? existing?.MAIN_CSID ?? null,
            ORD_ID: dto.ordId,
            PO_NO: dto.poNo,
            VENDOR_CODE: dto.vendorCode,
            INVOICE_NO:
                dto.invoiceNo ?? claim?.INVOICE_NO ?? existing?.INVOICE_NO ?? null,
            VENDOR_CN_NO: dto.vendorCnNo ?? existing?.VENDOR_CN_NO ?? null,
            CURRENCY: dto.currency ?? existing?.CURRENCY ?? 'THB',
            SUBTOTAL_AMOUNT: subtotalAmount,
            VAT_RATE: vatRate,
            VAT_AMOUNT: vatAmount,
            TOTAL_AMOUNT: totalAmount,
            STATUS:
                dto.status ??
                existing?.STATUS ??
                PurDebitNoteStatus.PENDING_APPROVAL,
            REASON: dto.reason ?? existing?.REASON ?? null,
            REQUESTER_EMPNO: dto.requesterEmpno,
        };

        const saved = await this.debitNotesRepo.saveDebitNote(headerPayload);
        await this.debitNotesRepo.replaceItems(saved.ID, normalizedItems);
        return (await this.debitNotesRepo.findById(saved.ID))!;
    }
}
