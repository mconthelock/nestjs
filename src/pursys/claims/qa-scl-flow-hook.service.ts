import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { PoFulfillmentService } from '../receiving/po-fulfillment.service';
import { ReceivingRepository } from '../receiving/receiving.repository';
import {
    ClaimFlowHookDto,
    SaveClaimSlipDto,
    ScmVendorResponseDto,
    UpdateClaimPricingDto,
} from './dto/claim-slip.dto';
import {
    ClaimSearchFilter,
    ClaimSlipRecord,
    QcClaimStatus,
    ScmClaimsClientService,
} from './scm-claims-client.service';

@Injectable()
export class QaSclFlowHookService {
    private readonly logger = new Logger(QaSclFlowHookService.name);

    constructor(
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
        return `QA-SCL${yr}-${run}`;
    }

    async getMasters() {
        return this.scmClaimsClient.getMasters();
    }

    async search(filter: ClaimSearchFilter) {
        return this.scmClaimsClient.searchClaims(filter);
    }

    async findById(id: number): Promise<ClaimSlipRecord> {
        return this.scmClaimsClient.getClaimDetail(id);
    }

    async findByWfFormKey(wfFormKey: string): Promise<ClaimSlipRecord | null> {
        return this.scmClaimsClient.getClaimByWfFormKey(wfFormKey);
    }

    async findByOrdId(ordId: number): Promise<ClaimSlipRecord[]> {
        return this.scmClaimsClient.getOrderClaims(ordId);
    }

    /**
     * บันทึก Draft หรือ Submit ฟอร์ม QA-SCL ลง SCM.CLAIM_MAIN / CLAIM_ITEM โดยตรง (Single Source of Truth)
     * - โหมด PO: Validate ordId/poNo/orddId และ REJECT_QTY <= RECEIVED_QTY
     * - โหมด MANUAL (ค่าแรง / ค่าขนส่ง / Item ประกอบ): ไม่บังคับ PO/ORDD_ID และเว้นราคาให้ Buyer กรอกภายหลังได้
     */
    async saveClaimSlip(dto: SaveClaimSlipDto): Promise<ClaimSlipRecord> {
        const claimMode: 'PO' | 'MANUAL' =
            dto.claimMode ?? (dto.ordId ? 'PO' : 'MANUAL');

        if (claimMode === 'PO') {
            if (!dto.ordId || !dto.poNo) {
                throw new BadRequestException(
                    'PO mode requires ordId and poNo',
                );
            }
        } else if (!dto.vendorCode || !dto.vendorCode.trim()) {
            throw new BadRequestException(
                'Manual claim mode requires vendorCode',
            );
        }

        for (let idx = 0; idx < dto.items.length; idx++) {
            const item = dto.items[idx];
            const received = this.toQty(item.receivedQty);
            const reject = this.toQty(item.rejectQty);
            const label =
                item.itemCode || item.itemDesc || `Line #${idx + 1}`;
            if (reject <= 0) {
                throw new BadRequestException(
                    `Reject/Claim quantity must be greater than 0 for item '${label}'`,
                );
            }
            if (claimMode === 'PO') {
                if (!item.orddId) {
                    throw new BadRequestException(
                        `PO mode requires orddId for item '${label}'`,
                    );
                }
                if (received > 0 && reject > received) {
                    throw new BadRequestException(
                        `Reject quantity (${reject}) cannot exceed received quantity (${received}) for item '${label}'`,
                    );
                }
            } else {
                const hasDesc = Boolean(
                    (item.itemDesc && item.itemDesc.trim()) ||
                        (item.itemCode && item.itemCode.trim()),
                );
                if (!hasDesc) {
                    throw new BadRequestException(
                        `Manual claim item #${idx + 1} requires a description or item code`,
                    );
                }
            }
        }

        const wfFormKey = this.buildWfFormKey(dto);
        const sclNo = this.generateSclNo(dto);
        const documentStatus = dto.status === 'DRAFT' ? 1 : 2;

        return this.scmClaimsClient.saveDraft({
            mainCsId: dto.id ?? null,
            sclNo,
            wfFormKey,
            claimMode,
            documentStatus,
            ordId: claimMode === 'PO' ? dto.ordId : null,
            poNo: dto.poNo?.trim() || null,
            vendorCode: dto.vendorCode.trim(),
            currency: dto.currency || 'THB',
            amecOpinion: dto.amecOpinion ?? null,
            remark: dto.remark ?? null,
            location: claimMode === 'MANUAL' ? 'AMEC' : null,
            actorEmpNo: dto.requesterEmpno,
            items: dto.items.map((item, idx) => {
                const hasUnitPrice =
                    item.unitPrice !== undefined && item.unitPrice !== null;
                const unitPrice = hasUnitPrice
                    ? this.toQty(item.unitPrice)
                    : null;
                const claimValue =
                    unitPrice !== null
                        ? this.toQty(this.toQty(item.rejectQty) * unitPrice)
                        : null;
                const defaultCode =
                    item.itemCategory === 'LABOR'
                        ? 'LABOR'
                        : item.itemCategory === 'FREIGHT'
                          ? 'FREIGHT'
                          : item.itemCategory === 'ASSEMBLY_PART'
                            ? 'ASM-PART'
                            : `MANUAL-${idx + 1}`;
                return {
                    orddId: item.orddId ?? null,
                    lineNo: item.poLineNo ?? idx + 1,
                    itemCategory:
                        item.itemCategory ??
                        (claimMode === 'MANUAL' ? 'OTHER' : null),
                    itemCode: (item.itemCode || '').trim() || defaultCode,
                    description: item.itemDesc ?? null,
                    receivedQty: this.toQty(item.receivedQty),
                    rejectQty: this.toQty(item.rejectQty),
                    unit: item.unit ?? (claimMode === 'MANUAL' ? 'JOB' : null),
                    unitPrice,
                    claimValue,
                    invoiceNo: dto.invoiceNo ?? null,
                    troubleCode: item.troubleCode ?? null,
                    modelCode: item.modelCode ?? null,
                    defectDetail: item.defectDetail ?? null,
                };
            }),
        });
    }

    /**
     * Buyer กรอกหรือปรับราคาต่อหน่วย (ORDD_PRICE) บน SCM.CLAIM_ITEM โดยตรง
     */
    async updateItemPricing(
        claimSlipId: number,
        dto: UpdateClaimPricingDto,
    ): Promise<ClaimSlipRecord> {
        return this.scmClaimsClient.updatePricing(claimSlipId, dto.items);
    }

    /**
     * Flow Hook เมื่อ QA-SCL Final Approved / Rejected / Returned
     * - อัปเดตสถานะใน SCM.CLAIM_MAIN โดยตรง (DOCUMENT_STATUS = 10 เมื่อ APPROVED)
     * - โหมด PO: เรียก PoFulfillmentService.recalculate(ordId) เพื่อหัก REJECT_QTY ออกจาก NetGoodQty ทันที
     */
    async handleFlowHook(dto: ClaimFlowHookDto) {
        let claim = await this.resolveClaim(dto);

        if (
            dto.action === 'REJECTED' ||
            dto.action === 'CANCELLED' ||
            dto.action === 'RETURNED'
        ) {
            const updated = await this.scmClaimsClient.updateStatus(
                claim.MAIN_CSID,
                dto.action,
                dto.remark,
            );
            return {
                claimSlipId: updated.ID,
                sclNo: updated.SCL_NO,
                mainCsId: updated.MAIN_CSID,
                status: updated.STATUS,
            };
        }

        // Apply Buyer pricing updates if supplied at Final Approval
        if (dto.itemPrices?.length) {
            claim = await this.scmClaimsClient.updatePricing(
                claim.MAIN_CSID,
                dto.itemPrices,
            );
        }

        const isManual = claim.CLAIM_MODE === 'MANUAL';

        // APPROVED → Publish in SCM (DOCUMENT_STATUS = 10 + vendor email)
        const scmResult = await this.scmClaimsClient.publishClaim({
            mainCsId: claim.MAIN_CSID,
            sclNo: claim.SCL_NO,
            wfFormKey: claim.WF_FORM_KEY,
            claimMode: isManual ? 'MANUAL' : 'PO',
            ordId: claim.ORD_ID,
            poNo: claim.PO_NO,
            vendorCode: claim.VENDOR_CODE || undefined,
            currency: claim.CURRENCY || 'THB',
            amecOpinion: claim.AMEC_OPINION,
            remark: claim.REMARK,
            location: isManual ? 'AMEC' : null,
            actorEmpNo: dto.actorEmpNo || 'SYSTEM',
            items: (claim.items || []).map((i) => ({
                orddId: i.ORDD_ID,
                lineNo: i.PO_LINE_NO,
                itemCategory: i.ITEM_CATEGORY,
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

        // Recalculate PO Fulfillment immediately with open reject qty deducted (PO mode only)
        let fulfillment: any = null;
        if (claim.ORD_ID && !isManual) {
            const { openRejectByLine, hasOpenClaims } =
                await this.scmClaimsClient.getOpenRejectSummaryByOrdId(
                    claim.ORD_ID,
                );

            fulfillment = await this.fulfillmentService.recalculate(
                claim.ORD_ID,
                {
                    sourceSystem: 'QA_SCL',
                    latestDocNo: claim.SCL_NO,
                    actorEmpNo: dto.actorEmpNo || 'SYSTEM',
                    openRejectByLine,
                    hasOpenClaims,
                },
            );
        }

        return {
            claimSlipId: scmResult.mainCsId,
            sclNo: claim.SCL_NO,
            mainCsId: scmResult.mainCsId,
            mainCsNum: scmResult.mainCsNum,
            status: QcClaimStatus.ISSUED_TO_VENDOR,
            fulfillment,
        };
    }

    /**
     * Callback จาก SCM เมื่อ Vendor ตอบกลับ (REPLACEMENT vs DEBIT_NOTE):
     * ข้อมูลถูกบันทึกใน SCM.CLAIM_MAIN แล้ว — ฝั่ง api แค่ตรวจสอบ Replacement Auto-Close ให้ PO
     */
    async handleVendorResponse(dto: ScmVendorResponseDto) {
        let claim: ClaimSlipRecord | null = null;
        if (dto.mainCsId) {
            claim = await this.scmClaimsClient.getClaimDetail(dto.mainCsId);
        } else if (dto.sclNo || dto.mainCsNum) {
            claim = await this.scmClaimsClient.getClaimBySclNo(
                (dto.sclNo || dto.mainCsNum)!,
            );
        }
        if (!claim) {
            throw new NotFoundException(
                `Claim not found in SCM for mainCsId=${dto.mainCsId ?? '-'}, sclNo=${dto.sclNo ?? dto.mainCsNum ?? '-'}`,
            );
        }

        const resolution =
            dto.decision === 'ACCEPT'
                ? dto.resolutionType ||
                  claim.RESOLUTION_TYPE ||
                  (dto.replacementDate ? 'REPLACEMENT' : 'DEBIT_NOTE')
                : null;
        const effectiveStatus =
            dto.decision === 'ACCEPT'
                ? resolution === 'REPLACEMENT'
                    ? QcClaimStatus.WAITING_REPLACEMENT
                    : QcClaimStatus.WAITING_DEBIT_NOTE
                : claim.STATUS;

        let replacementAutoClosed = false;
        let fulfillment: any = null;
        if (
            effectiveStatus === QcClaimStatus.WAITING_REPLACEMENT &&
            claim.ORD_ID
        ) {
            const check = await this.reconcileReplacementClaimsForOrder(
                claim.ORD_ID,
                'SCM_VENDOR_RESPONSE',
            );
            replacementAutoClosed = check.closedClaimIds.includes(
                claim.MAIN_CSID,
            );
            fulfillment = check.fulfillment;
        }

        return {
            claimSlipId: claim.MAIN_CSID,
            sclNo: claim.SCL_NO,
            mainCsId: claim.MAIN_CSID,
            status: replacementAutoClosed
                ? QcClaimStatus.CLOSED_BY_REPLACEMENT
                : effectiveStatus,
            resolutionType: resolution,
            vendorStatus: dto.decision === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED',
            replacementAutoClosed,
            fulfillment,
        };
    }

    /**
     * ตรวจสอบ Claim สถานะ WAITING_REPLACEMENT ของ PO ใน SCM:
     * หากยอดรับสะสมจากคลัง (TotalReceived) ของทุก Line >= Receivedเดิม + RejectQty
     * ให้ปิด Claim ใน SCM (DOCUMENT_STATUS = 20) + Recalculate PO เพื่อ Auto-Close 100%
     */
    async reconcileReplacementClaimsForOrder(
        ordId: number,
        actorEmpNo = 'SYSTEM',
    ): Promise<{
        closedClaimIds: number[];
        fulfillment: any;
    }> {
        const orderClaims = await this.scmClaimsClient.getOrderClaims(ordId);
        const waitingClaims = orderClaims.filter(
            (c) => c.STATUS === QcClaimStatus.WAITING_REPLACEMENT,
        );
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
            const items = (claim.items || []).filter((i) => i.ORDD_ID !== null);
            if (!items.length) continue;

            const allReplaced = items.every((item) => {
                const totalReceived =
                    totalReceivedByLine.get(item.ORDD_ID as number) ?? 0;
                const requiredTotal = this.toQty(
                    this.toQty(item.RECEIVED_QTY) + this.toQty(item.REJECT_QTY),
                );
                return totalReceived >= requiredTotal;
            });

            if (allReplaced) {
                await this.scmClaimsClient.closeClaim(claim.MAIN_CSID, {
                    resolutionType: 'REPLACEMENT',
                    referenceNo: claim.SCL_NO,
                    remark: 'Replacement quantity received in full',
                    actorEmpNo,
                });
                closedClaimIds.push(claim.MAIN_CSID);
            }
        }

        let fulfillment: any = null;
        if (closedClaimIds.length > 0) {
            const { openRejectByLine, hasOpenClaims } =
                await this.scmClaimsClient.getOpenRejectSummaryByOrdId(ordId);
            fulfillment = await this.fulfillmentService.recalculate(ordId, {
                sourceSystem: 'QA_SCL_REPLACEMENT',
                actorEmpNo,
                openRejectByLine,
                hasOpenClaims,
            });
        }

        return { closedClaimIds, fulfillment };
    }

    private async resolveClaim(dto: ClaimFlowHookDto): Promise<ClaimSlipRecord> {
        let claim: ClaimSlipRecord | null = null;
        if (dto.claimSlipId) {
            claim = await this.scmClaimsClient
                .getClaimDetail(dto.claimSlipId)
                .catch(() => null);
        }
        if (!claim && dto.wfFormKey) {
            claim = await this.scmClaimsClient.getClaimByWfFormKey(
                dto.wfFormKey,
            );
        }
        if (!claim && dto.sclNo) {
            claim = await this.scmClaimsClient.getClaimBySclNo(dto.sclNo);
        }
        if (!claim) {
            throw new NotFoundException('Claim Slip not found in SCM');
        }
        return claim;
    }
}
