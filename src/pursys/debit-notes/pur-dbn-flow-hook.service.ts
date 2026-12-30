import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import {
    PurDebitNote,
    PurDebitNoteStatus,
} from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTES.entity';
import { MailService } from 'src/common/services/mail/mail.service';
import { ScmClaimsClientService } from '../claims/scm-claims-client.service';
import { OrdersService } from '../orders/orders.service';
import { PoFulfillmentService } from '../receiving/po-fulfillment.service';
import { DebitNotesRepository } from './debit-notes.repository';
import { DebitNoteFlowHookDto } from './dto/debit-note.dto';

@Injectable()
export class PurDbnFlowHookService {
    private readonly logger = new Logger(PurDbnFlowHookService.name);

    constructor(
        private readonly debitNotesRepo: DebitNotesRepository,
        private readonly ordersService: OrdersService,
        private readonly scmClaimsClient: ScmClaimsClientService,
        private readonly fulfillmentService: PoFulfillmentService,
        private readonly mailService: MailService,
    ) {}

    private async resolveDebitNote(
        dto: DebitNoteFlowHookDto,
    ): Promise<PurDebitNote> {
        let dbn: PurDebitNote | null = null;
        if (dto.debitNoteId) {
            dbn = await this.debitNotesRepo.findById(dto.debitNoteId);
        } else if (dto.wfFormKey) {
            dbn = await this.debitNotesRepo.findByWfFormKey(dto.wfFormKey);
        } else if (dto.dbnNo) {
            dbn = await this.debitNotesRepo.findByDbnNo(dto.dbnNo);
        }

        if (!dbn) {
            throw new NotFoundException('PUR Debit Note not found');
        }
        return dbn;
    }

    private buildAccNotificationHtml(dbn: PurDebitNote): string {
        const rowsHtml = (dbn.items || [])
            .map(
                (item, idx) =>
                    `<tr>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;">${idx + 1}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;">${item.ITEM_CODE}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;">${item.ITEM_DESC || '-'}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${Number(item.ORIGINAL_PO_QTY).toFixed(2)}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${Number(item.DBN_QTY).toFixed(2)}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${Number(item.NEW_PO_QTY).toFixed(2)}</td>` +
                    `<td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${Number(item.LINE_AMOUNT).toFixed(2)}</td>` +
                    `</tr>`,
            )
            .join('');

        return `
            <div style="font-family:Arial,sans-serif;font-size:14px;color:#222;">
                <h2 style="margin:0 0 12px;">[PUR-DBN] Debit Note Approved — ${dbn.DBN_NO}</h2>
                <p>เรียน แผนกบัญชี (ACC),</p>
                <p>เอกสารใบลดหนี้ <strong>${dbn.DBN_NO}</strong> ได้รับการอนุมัติครบถ้วนและปรับลดจำนวน PO เรียบร้อยแล้ว โดยมีรายละเอียดดังนี้:</p>
                <ul>
                    <li><strong>PO No.:</strong> ${dbn.PO_NO}</li>
                    <li><strong>QC Claim Slip (SCL No.):</strong> ${dbn.SCL_NO}</li>
                    <li><strong>Vendor Code:</strong> ${dbn.VENDOR_CODE}</li>
                    <li><strong>Invoice No.:</strong> ${dbn.INVOICE_NO || '-'}</li>
                    <li><strong>Vendor CN No.:</strong> ${dbn.VENDOR_CN_NO || '-'}</li>
                    <li><strong>Subtotal:</strong> ${Number(dbn.SUBTOTAL_AMOUNT).toFixed(2)} ${dbn.CURRENCY}</li>
                    <li><strong>VAT (${Number(dbn.VAT_RATE).toFixed(2)}%):</strong> ${Number(dbn.VAT_AMOUNT).toFixed(2)} ${dbn.CURRENCY}</li>
                    <li><strong>Total Debit Note Amount:</strong> ${Number(dbn.TOTAL_AMOUNT).toFixed(2)} ${dbn.CURRENCY}</li>
                </ul>
                <table style="border-collapse:collapse;width:100%;margin-top:12px;">
                    <thead>
                        <tr style="background:#f2f2f2;">
                            <th style="padding:6px 8px;border:1px solid #ddd;">#</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">Item Code</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">Description</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">Original PO Qty</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">DBN Qty</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">New PO Qty</th>
                            <th style="padding:6px 8px;border:1px solid #ddd;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    /**
     * 3B.2: Flow Hook เมื่อ PUR-DBN Final Approved / Rejected / Returned
     * 1. เรียก backend-scm /debit-note-adjust ลด ORDD_QTY
     * 2. ปิดสถานะ QC_CLAIM_SLIPS & SCM.CLAIM_MAIN เป็น CLOSED_BY_DEBIT_NOTE
     * 3. ส่ง Notification / Email แจ้งแผนกบัญชี (ACC) + บันทึก ACC_NOTIFIED_AT
     * 4. เรียก PoFulfillmentService.recalculateAndCloseIfFull(ordId) → ปิดจบ PO อัตโนมัติหากครบ 100%
     * 5. (ถ้าเป็น Indirect PO ที่มี Budget) ปรับลดยอด BUDGET_TRANSACTIONS
     */
    async handleFlowHook(dto: DebitNoteFlowHookDto) {
        const dbn = await this.resolveDebitNote(dto);

        if (dto.action === 'REJECTED' || dto.action === 'CANCELLED') {
            dbn.STATUS =
                dto.action === 'REJECTED'
                    ? PurDebitNoteStatus.REJECTED
                    : PurDebitNoteStatus.CANCELLED;
            if (dto.remark) dbn.REASON = dto.remark;
            await this.debitNotesRepo.saveDebitNote(dbn);
            return {
                debitNoteId: dbn.ID,
                dbnNo: dbn.DBN_NO,
                status: dbn.STATUS,
            };
        }

        if (dto.action === 'RETURNED') {
            dbn.STATUS = PurDebitNoteStatus.DRAFT;
            if (dto.remark) dbn.REASON = dto.remark;
            await this.debitNotesRepo.saveDebitNote(dbn);
            return {
                debitNoteId: dbn.ID,
                dbnNo: dbn.DBN_NO,
                status: dbn.STATUS,
            };
        }

        // Idempotent retry: หากดำเนินการครบทุกขั้นตอนแล้ว (COMPLETED) ให้คืนผลเดิมโดยไม่ยิงซ้ำ
        if (
            dbn.STATUS === PurDebitNoteStatus.COMPLETED &&
            dbn.PO_ADJUSTED_AT &&
            dbn.ACC_NOTIFIED_AT
        ) {
            return {
                debitNoteId: dbn.ID,
                dbnNo: dbn.DBN_NO,
                status: dbn.STATUS,
                alreadyCompleted: true,
                poAdjustedAt: dbn.PO_ADJUSTED_AT,
                accNotifiedAt: dbn.ACC_NOTIFIED_AT,
            };
        }

        if (!dbn.items || dbn.items.length === 0) {
            throw new BadRequestException(
                `PUR-DBN '${dbn.DBN_NO}' has no line items to adjust`,
            );
        }

        const now = new Date();
        const actorEmpNo = dto.actorEmpNo || dbn.REQUESTER_EMPNO || 'PUR_DBN';

        // Step 1: เรียก backend-scm /debit-note-adjust ลด ORDD_QTY
        let poAdjustResult: any = null;
        if (!dbn.PO_ADJUSTED_AT) {
            const adjustRes = await this.ordersService.debitNoteAdjust(
                dbn.ORD_ID,
                {
                    dbnNo: dbn.DBN_NO,
                    wfFormKey: dbn.WF_FORM_KEY,
                    sclNo: dbn.SCL_NO,
                    actorEmpNo,
                    items: dbn.items.map((item) => ({
                        orddId: item.ORDD_ID,
                        reduceQty: Number(item.DBN_QTY),
                    })),
                },
            );
            poAdjustResult = adjustRes?.data ?? adjustRes;
            dbn.PO_ADJUSTED_AT = now;
        }

        // Step 2: ปิดสถานะ QC_CLAIM_SLIPS & SCM.CLAIM_MAIN เป็น CLOSED_BY_DEBIT_NOTE
        let closedClaimId: number | null = null;
        if (dbn.CLAIM_SLIP_ID) {
            const closedClaim =
                await this.debitNotesRepo.closeClaimSlipByDebitNote(
                    dbn.CLAIM_SLIP_ID,
                    dbn.items,
                    now,
                );
            closedClaimId = closedClaim?.ID ?? dbn.CLAIM_SLIP_ID;
        }

        if (dbn.MAIN_CSID) {
            await this.scmClaimsClient.closeClaim(dbn.MAIN_CSID, {
                resolutionType: 'DEBIT_NOTE',
                referenceNo: dbn.DBN_NO,
                remark: `Closed by approved Debit Note ${dbn.DBN_NO}`,
                actorEmpNo,
            });
        }

        // Step 3: ส่ง Notification / Email แจ้งแผนกบัญชี (ACC) + บันทึก ACC_NOTIFIED_AT
        let accNotified = Boolean(dbn.ACC_NOTIFIED_AT);
        if (!dbn.ACC_NOTIFIED_AT) {
            const recipients =
                dto.accNotifyEmails && dto.accNotifyEmails.length > 0
                    ? dto.accNotifyEmails
                    : [
                          process.env.ACC_NOTIFY_EMAIL ||
                              process.env.MAIL_ACC ||
                              'acc@amec.co.th',
                      ];

            try {
                await this.mailService.sendMail({
                    to: recipients,
                    subject: `[PUR-DBN] Debit Note Approved: ${dbn.DBN_NO} (PO ${dbn.PO_NO})`,
                    html: this.buildAccNotificationHtml(dbn),
                });
                dbn.ACC_NOTIFIED_AT = now;
                accNotified = true;
            } catch (err: any) {
                this.logger.error(
                    `Failed to send ACC notification email for ${dbn.DBN_NO}: ${err?.message || err}`,
                );
                dbn.SYNC_ERROR = `ACC notification failed: ${err?.message || err}`.slice(
                    0,
                    950,
                );
                throw err;
            }
        }

        // Step 4: เรียก PoFulfillmentService.recalculateAndCloseIfFull(ordId) → ปิดจบ PO อัตโนมัติหากครบ 100%
        const fulfillment =
            await this.fulfillmentService.recalculateAndCloseIfFull(
                dbn.ORD_ID,
                {
                    sourceSystem: 'PUR_DBN',
                    latestDocNo: dbn.DBN_NO,
                    actorEmpNo,
                },
            );

        // Step 5: (ถ้าเป็น Indirect PO ที่มี Budget) ปรับลดยอด BUDGET_TRANSACTIONS
        const budgetAdjustment =
            await this.debitNotesRepo.adjustIndirectPoBudgetForDebitNote({
                poNo: dbn.PO_NO,
                dbnNo: dbn.DBN_NO,
                reduceAmount: Number(dbn.SUBTOTAL_AMOUNT || dbn.TOTAL_AMOUNT),
                currency: dbn.CURRENCY,
                actorEmpNo,
            });

        dbn.STATUS = PurDebitNoteStatus.COMPLETED;
        dbn.APPROVED_BY = actorEmpNo;
        dbn.APPROVED_AT = dbn.APPROVED_AT || now;
        dbn.SYNC_ERROR = null;
        await this.debitNotesRepo.saveDebitNote(dbn);

        return {
            debitNoteId: dbn.ID,
            dbnNo: dbn.DBN_NO,
            status: dbn.STATUS,
            alreadyCompleted: false,
            poAdjustedAt: dbn.PO_ADJUSTED_AT,
            accNotifiedAt: dbn.ACC_NOTIFIED_AT,
            accNotified,
            closedClaimId,
            poAdjustResult,
            fulfillment,
            budgetAdjusted: Boolean(budgetAdjustment),
        };
    }
}
