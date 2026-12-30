import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import {
    QcClaimSlip,
    QcClaimStatus,
} from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { PoFulfillmentService } from '../receiving/po-fulfillment.service';
import { ReceivingRepository } from '../receiving/receiving.repository';
import { ClaimsRepository, ClaimSearchFilter } from './claims.repository';
import {
    ClaimFlowHookDto,
    SaveClaimSlipDto,
    ScmVendorResponseDto,
} from './dto/claim-slip.dto';
import { ScmClaimsClientService } from './scm-claims-client.service';

@Injectable()
export class QcSclFlowHookService {
    private readonly logger = new Logger(QcSclFlowHookService.name);

    constructor(
        private readonly claimsRepo: ClaimsRepository,
        private readonly scmClaimsClient: ScmClaimsClientService,
        private readonly fulfillmentService: PoFulfillmentService,
        private readonly receivingRepo: ReceivingRepository,
    ) {}

    private toQty(value: number | string | null | undefined): number {
        return Number(Number(value ?? 0).toFixed(4));
    }

    private buildWfFormKey(dto: SaveClaimSlipDto): string | null {
        if (dto.wfFormKey) return dto.wfFormKey;
        if (dto.nfrmno && dto.vorgno && dto.cyear && dto.cyear2 && dto.nrunno) {
            return `${dto.nfrmno}-${dto.vorgno}-${dto.cyear}-${dto.cyear2}-${dto.nrunno}`;
        }
        return null;
    }

    private generateSclNo(dto: SaveClaimSlipDto): string {
        if (dto.sclNo) return dto.sclNo;
        const yr = dto.cyear || String(new Date().getFullYear()).slice(-2);
        const run = dto.nrunno
            ? String(dto.nrunno).padStart(6, '0')
            : String(Date.now()).slice(-6);
        return `QC-SCL${yr}-${run}`;
    }

    async getMasters() {
        return this.scmClaimsClient.getMasters();
    }

    async search(filter: ClaimSearchFilter) {
        return this.claimsRepo.search(filter);
    }

    async findById(id: number) {
        const claim = await this.claimsRepo.findById(id);
        if (!claim) {
            throw new NotFoundException(`QC Claim Slip #${id} not found`);
        }
        let scmDetail: any = null;
        if (claim.MAIN_CSID) {
            scmDetail = await this.scmClaimsClient
                .getClaimDetail(claim.MAIN_CSID)
                .catch(() => null);
        }
        return {
            ...claim,
            scmDetail,
        };
    }

    async findByWfFormKey(wfFormKey: string) {
        const claim = await this.claimsRepo.findByWfFormKey(wfFormKey);
        if (!claim) {
            return null;
        }
        let scmDetail: any = null;
        if (claim.MAIN_CSID) {
            scmDetail = await this.scmClaimsClient
                .getClaimDetail(claim.MAIN_CSID)
                .catch(() => null);
        }
        return {
            ...claim,
            scmDetail,
        };
    }

    async findByOrdId(ordId: number) {
        return this.claimsRepo.findByOrdId(ordId);
    }

    /**
     * บันทึก Draft หรือ Submit ฟอร์ม QC-SCL พร้อม Validate REJECT_QTY <= RECEIVED_QTY
     */
    async saveClaimSlip(dto: SaveClaimSlipDto): Promise<QcClaimSlip> {
        for (const item of dto.items) {
            const received = this.toQty(item.receivedQty);
            const reject = this.toQty(item.rejectQty);
            if (reject <= 0) {
                throw new BadRequestException(
                    `Reject quantity must be greater than 0 for item '${item.itemCode}'`,
                );
            }
            if (received > 0 && reject > received) {
                throw new BadRequestException(
                    `Reject quantity (${reject}) cannot exceed received quantity (${received}) for item '${item.itemCode}'`,
                );
            }
        }

        const wfFormKey = this.buildWfFormKey(dto);
        let existing: QcClaimSlip | null = null;
        if (dto.id) {
            existing = await this.claimsRepo.findById(dto.id);
        } else if (wfFormKey) {
            existing = await this.claimsRepo.findByWfFormKey(wfFormKey);
        } else if (dto.sclNo) {
            existing = await this.claimsRepo.findBySclNo(dto.sclNo);
        }

        const headerPayload: Partial<QcClaimSlip> = {
            ...(existing ? { ID: existing.ID } : {}),
            SCL_NO: existing?.SCL_NO || this.generateSclNo(dto),
            NFRMNO: dto.nfrmno ?? existing?.NFRMNO ?? 28,
            VORGNO: dto.vorgno ?? existing?.VORGNO ?? '000401',
            CYEAR: dto.cyear ?? existing?.CYEAR ?? '26',
            CYEAR2: dto.cyear2 ?? existing?.CYEAR2 ?? null,
            NRUNNO: dto.nrunno ?? existing?.NRUNNO ?? null,
            WF_FORM_KEY: wfFormKey ?? existing?.WF_FORM_KEY ?? null,
            ORD_ID: dto.ordId,
            PO_NO: dto.poNo,
            VENDOR_CODE: dto.vendorCode,
            INVOICE_NO: dto.invoiceNo ?? existing?.INVOICE_NO ?? null,
            DEPT_CODE: dto.deptCode ?? existing?.DEPT_CODE ?? null,
            STATUS:
                dto.status ??
                existing?.STATUS ??
                QcClaimStatus.PENDING_APPROVAL,
            AMEC_OPINION: dto.amecOpinion ?? existing?.AMEC_OPINION ?? null,
            REMARK: dto.remark ?? existing?.REMARK ?? null,
            REQUESTER_EMPNO: dto.requesterEmpno,
        };

        const saved = await this.claimsRepo.saveClaimSlip(headerPayload);

        const itemsToSave = dto.items.map((item) => {
            const unitPrice =
                item.unitPrice !== undefined ? this.toQty(item.unitPrice) : null;
            const estAmount =
                unitPrice !== null
                    ? this.toQty(this.toQty(item.rejectQty) * unitPrice)
                    : null;
            return {
                ORDD_ID: item.orddId,
                PO_LINE_NO: item.poLineNo ?? null,
                ITEM_CODE: item.itemCode,
                ITEM_DESC: item.itemDesc ?? null,
                RECEIVED_QTY: this.toQty(item.receivedQty),
                REJECT_QTY: this.toQty(item.rejectQty),
                REPLACEMENT_RECEIVED_QTY: 0,
                DEBIT_NOTE_QTY: 0,
                UNIT: item.unit ?? null,
                UNIT_PRICE: unitPrice,
                CURRENCY: item.currency ?? null,
                ESTIMATED_CLAIM_AMOUNT: estAmount,
                TROUBLE_CODE: item.troubleCode ?? null,
                MODEL_CODE: item.modelCode ?? null,
                DEFECT_DETAIL: item.defectDetail ?? null,
            };
        });

        await this.claimsRepo.replaceItems(saved.ID, itemsToSave);
        return (await this.claimsRepo.findById(saved.ID))!;
    }

    /**
     * 2B.2: Flow Hook เมื่อ QC-SCL Final Approved / Rejected / Returned
     * - เมื่อ APPROVED: Publish ลง SCM CLAIM_MAIN/CLAIM_ITEM + บันทึก MAIN_CSID/MAIN_CSNUM
     *   + เรียก PoFulfillmentService.recalculate(ordId) เพื่อหัก REJECT_QTY ออกจาก NetGoodQty ทันที
     */
    async handleFlowHook(dto: ClaimFlowHookDto) {
        const claim = await this.resolveClaim(dto);

        if (dto.action === 'REJECTED' || dto.action === 'CANCELLED') {
            claim.STATUS =
                dto.action === 'REJECTED'
                    ? QcClaimStatus.REJECTED
                    : QcClaimStatus.CANCELLED;
            if (dto.remark) claim.REMARK = dto.remark;
            await this.claimsRepo.saveClaimSlip(claim);
            return {
                claimSlipId: claim.ID,
                sclNo: claim.SCL_NO,
                status: claim.STATUS,
            };
        }

        if (dto.action === 'RETURNED') {
            claim.STATUS = QcClaimStatus.DRAFT;
            if (dto.remark) claim.REMARK = dto.remark;
            await this.claimsRepo.saveClaimSlip(claim);
            return {
                claimSlipId: claim.ID,
                sclNo: claim.SCL_NO,
                status: claim.STATUS,
            };
        }

        // APPROVED → Publish to SCM + deduct open reject qty from NetGoodQty
        const scmResult = await this.scmClaimsClient.publishClaim({
            mainCsId: claim.MAIN_CSID,
            sclNo: claim.SCL_NO,
            wfFormKey: claim.WF_FORM_KEY,
            ordId: claim.ORD_ID,
            poNo: claim.PO_NO,
            vendorCode: claim.VENDOR_CODE,
            amecOpinion: claim.AMEC_OPINION,
            remark: claim.REMARK,
            actorEmpNo: dto.actorEmpNo || 'SYSTEM',
            items: (claim.items || []).map((i) => ({
                orddId: i.ORDD_ID,
                lineNo: i.PO_LINE_NO,
                itemCode: i.ITEM_CODE,
                description: i.ITEM_DESC,
                receivedQty: this.toQty(i.RECEIVED_QTY),
                rejectQty: this.toQty(i.REJECT_QTY),
                unit: i.UNIT,
                unitPrice: i.UNIT_PRICE !== null ? this.toQty(i.UNIT_PRICE) : null,
                claimValue:
                    i.ESTIMATED_CLAIM_AMOUNT !== null
                        ? this.toQty(i.ESTIMATED_CLAIM_AMOUNT)
                        : null,
                invoiceNo: claim.INVOICE_NO,
                troubleCode: i.TROUBLE_CODE,
                modelCode: i.MODEL_CODE,
                defectDetail: i.DEFECT_DETAIL,
            })),
            attachments: dto.attachments,
        });

        claim.MAIN_CSID = scmResult.mainCsId;
        claim.MAIN_CSNUM = scmResult.mainCsNum;
        claim.STATUS = QcClaimStatus.ISSUED_TO_VENDOR;
        claim.APPROVED_BY = dto.actorEmpNo || 'SYSTEM';
        claim.APPROVED_AT = new Date();
        await this.claimsRepo.saveClaimSlip(claim);

        // Recalculate PO Fulfillment immediately with open reject qty deducted
        const { openRejectByLine, hasOpenClaims } =
            await this.claimsRepo.getOpenRejectSummaryByOrdId(claim.ORD_ID);

        const fulfillment = await this.fulfillmentService.recalculate(
            claim.ORD_ID,
            {
                sourceSystem: 'QC_SCL',
                latestDocNo: claim.SCL_NO,
                actorEmpNo: dto.actorEmpNo || 'SYSTEM',
                openRejectByLine,
                hasOpenClaims,
            },
        );

        return {
            claimSlipId: claim.ID,
            sclNo: claim.SCL_NO,
            mainCsId: claim.MAIN_CSID,
            mainCsNum: claim.MAIN_CSNUM,
            status: claim.STATUS,
            fulfillment,
        };
    }

    /**
     * 2B.2: Callback จาก SCM เมื่อ Vendor ตอบกลับ (REPLACEMENT vs DEBIT_NOTE)
     */
    async handleVendorResponse(dto: ScmVendorResponseDto) {
        let claim: QcClaimSlip | null = null;
        if (dto.mainCsId) {
            claim = await this.claimsRepo.findByMainCsId(dto.mainCsId);
        }
        if (!claim && (dto.sclNo || dto.mainCsNum)) {
            claim = await this.claimsRepo.findBySclNo(
                (dto.sclNo || dto.mainCsNum)!,
            );
        }
        if (!claim) {
            throw new NotFoundException(
                `QC Claim Slip not found for mainCsId=${dto.mainCsId ?? '-'}, sclNo=${dto.sclNo ?? dto.mainCsNum ?? '-'}`,
            );
        }

        claim.VENDOR_RESPONDED_AT = new Date();

        if (dto.decision === 'ACCEPT') {
            const resolution =
                dto.resolutionType ||
                (dto.replacementDate ? 'REPLACEMENT' : 'DEBIT_NOTE');
            claim.VENDOR_STATUS = 'ACCEPTED';
            claim.RESOLUTION_TYPE = resolution;
            claim.REPLACEMENT_DUE_DATE = dto.replacementDate
                ? new Date(dto.replacementDate)
                : null;
            claim.STATUS =
                resolution === 'REPLACEMENT'
                    ? QcClaimStatus.WAITING_REPLACEMENT
                    : QcClaimStatus.WAITING_DEBIT_NOTE;
        } else {
            claim.VENDOR_STATUS = 'REJECTED';
            if (dto.rejectOpinion) {
                claim.REMARK = claim.REMARK
                    ? `${claim.REMARK}\n[Vendor Rejected] ${dto.rejectOpinion}`
                    : `[Vendor Rejected] ${dto.rejectOpinion}`;
            }
        }

        await this.claimsRepo.saveClaimSlip(claim);

        // If vendor chose REPLACEMENT and replacement qty was already received, try auto-closing claim + PO
        let replacementAutoClosed = false;
        let fulfillment: any = null;
        if (claim.STATUS === QcClaimStatus.WAITING_REPLACEMENT) {
            const check = await this.reconcileReplacementClaimsForOrder(
                claim.ORD_ID,
                'SCM_VENDOR_RESPONSE',
            );
            replacementAutoClosed = check.closedClaimIds.includes(claim.ID);
            fulfillment = check.fulfillment;
        }

        return {
            claimSlipId: claim.ID,
            sclNo: claim.SCL_NO,
            mainCsId: claim.MAIN_CSID,
            status: replacementAutoClosed
                ? QcClaimStatus.CLOSED_BY_REPLACEMENT
                : claim.STATUS,
            resolutionType: claim.RESOLUTION_TYPE,
            vendorStatus: claim.VENDOR_STATUS,
            replacementAutoClosed,
            fulfillment,
        };
    }

    /**
     * ตรวจสอบ Claim สถานะ WAITING_REPLACEMENT ของ PO:
     * หากยอดรับสะสมจากคลัง (TotalReceived) ของทุก Line >= Receivedเดิม + RejectQty
     * ให้ปิด Claim เป็น CLOSED_BY_REPLACEMENT + แจ้ง SCM close + Recalculate PO เพื่อ Auto-Close 100%
     */
    async reconcileReplacementClaimsForOrder(
        ordId: number,
        actorEmpNo = 'SYSTEM',
    ): Promise<{
        closedClaimIds: number[];
        fulfillment: any;
    }> {
        const waitingClaims =
            await this.claimsRepo.findWaitingReplacementByOrdId(ordId);
        if (!waitingClaims.length) {
            return { closedClaimIds: [], fulfillment: null };
        }

        const txs = await this.receivingRepo.findByOrdId(ordId);
        const totalReceivedByLine = new Map<number, number>();
        for (const tx of txs) {
            if (!tx.ORDD_ID) continue;
            totalReceivedByLine.set(
                tx.ORDD_ID,
                this.toQty(
                    (totalReceivedByLine.get(tx.ORDD_ID) ?? 0) +
                        this.toQty(tx.QTY),
                ),
            );
        }

        const closedClaimIds: number[] = [];

        for (const claim of waitingClaims) {
            const items = claim.items || [];
            if (!items.length) continue;

            const allReplaced = items.every((item) => {
                const totalReceived = totalReceivedByLine.get(item.ORDD_ID) ?? 0;
                const requiredTotal = this.toQty(
                    this.toQty(item.RECEIVED_QTY) + this.toQty(item.REJECT_QTY),
                );
                return totalReceived >= requiredTotal;
            });

            if (allReplaced) {
                claim.STATUS = QcClaimStatus.CLOSED_BY_REPLACEMENT;
                claim.CLOSED_AT = new Date();
                await this.claimsRepo.saveClaimSlip(claim);

                await this.claimsRepo.replaceItems(
                    claim.ID,
                    items.map((i) => ({
                        ORDD_ID: i.ORDD_ID,
                        PO_LINE_NO: i.PO_LINE_NO,
                        ITEM_CODE: i.ITEM_CODE,
                        ITEM_DESC: i.ITEM_DESC,
                        RECEIVED_QTY: i.RECEIVED_QTY,
                        REJECT_QTY: i.REJECT_QTY,
                        REPLACEMENT_RECEIVED_QTY: i.REJECT_QTY,
                        DEBIT_NOTE_QTY: i.DEBIT_NOTE_QTY,
                        UNIT: i.UNIT,
                        UNIT_PRICE: i.UNIT_PRICE,
                        CURRENCY: i.CURRENCY,
                        ESTIMATED_CLAIM_AMOUNT: i.ESTIMATED_CLAIM_AMOUNT,
                        TROUBLE_CODE: i.TROUBLE_CODE,
                        MODEL_CODE: i.MODEL_CODE,
                        DEFECT_DETAIL: i.DEFECT_DETAIL,
                    })),
                );

                if (claim.MAIN_CSID) {
                    await this.scmClaimsClient
                        .closeClaim(claim.MAIN_CSID, {
                            resolutionType: 'REPLACEMENT',
                            referenceNo: claim.SCL_NO,
                            remark: 'Replacement quantity received in full',
                            actorEmpNo,
                        })
                        .catch((err) => {
                            this.logger.warn(
                                `Failed to close SCM claim ${claim.MAIN_CSID}: ${err?.message || err}`,
                            );
                        });
                }

                closedClaimIds.push(claim.ID);
            }
        }

        let fulfillment: any = null;
        if (closedClaimIds.length > 0) {
            const { openRejectByLine, hasOpenClaims } =
                await this.claimsRepo.getOpenRejectSummaryByOrdId(ordId);
            fulfillment = await this.fulfillmentService.recalculate(ordId, {
                sourceSystem: 'QC_SCL_REPLACEMENT',
                actorEmpNo,
                openRejectByLine,
                hasOpenClaims,
            });
        }

        return { closedClaimIds, fulfillment };
    }

    private async resolveClaim(dto: ClaimFlowHookDto): Promise<QcClaimSlip> {
        let claim: QcClaimSlip | null = null;
        if (dto.claimSlipId) {
            claim = await this.claimsRepo.findById(dto.claimSlipId);
        }
        if (!claim && dto.wfFormKey) {
            claim = await this.claimsRepo.findByWfFormKey(dto.wfFormKey);
        }
        if (!claim && dto.sclNo) {
            claim = await this.claimsRepo.findBySclNo(dto.sclNo);
        }
        if (!claim) {
            throw new NotFoundException('QC Claim Slip not found');
        }
        return claim;
    }
}
