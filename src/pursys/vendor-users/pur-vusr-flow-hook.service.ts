import { Injectable, Logger } from '@nestjs/common';
import {
    VendorUserActionType,
    VendorUserRequest,
    VendorUserRequestStatus,
} from 'src/common/Entities/pursys/table/VENDOR_USER_REQUESTS.entity';
import { ScmUsersClientService } from './scm-users-client.service';
import {
    VendorUsersRepository,
    VendorUserWebformKey,
} from './vendor-users.repository';

export interface PurVusrFlowActionHookPayload {
    form: VendorUserWebformKey;
    action: string;
    actorEmpno: string;
    remark?: string;
}

export function mapStatusLabelToScmInt(status?: string | null): number {
    if (!status) return 1;
    const upper = String(status).trim().toUpperCase();
    if (upper === '1' || upper === 'ACTIVE') return 1;
    if (upper === '0' || upper === 'PENDING') return 0;
    return 2; // INACTIVE / LOCKED
}

@Injectable()
export class PurVusrFlowHookService {
    private readonly logger = new Logger(PurVusrFlowHookService.name);

    constructor(
        private readonly repo: VendorUsersRepository,
        private readonly scmClient: ScmUsersClientService,
    ) {}

    /**
     * Sync an approved VendorUserRequest into backend-scm master USERS table.
     * Shared by both the Webform approval hook and manual retrySync.
     */
    async applyApprovedRequestToMaster(
        req: VendorUserRequest,
        actorEmpno?: string,
    ): Promise<VendorUserRequest> {
        const now = new Date();
        try {
            let targetUserId = req.TARGET_USER_ID;

            if (req.ACTION_TYPE === VendorUserActionType.CREATE) {
                const created = await this.scmClient.createUser({
                    USR_LOGIN: req.USER_LOGIN,
                    USR_NAME: req.USER_NAME,
                    USR_EMAIL: req.USER_EMAIL,
                    VND_CODE: req.VND_CODE,
                    VND_NAME: req.VND_NAME || undefined,
                    USR_STATUS: 1, // Active upon final approval
                    GROUPS: 16,
                    PROD_ID: req.USER_ROLE || null,
                });
                targetUserId = created?.USR_ID ?? targetUserId;
            } else if (req.ACTION_TYPE === VendorUserActionType.UPDATE) {
                if (!req.TARGET_USER_ID) {
                    throw new Error(
                        `Missing TARGET_USER_ID on UPDATE request #${req.ID}`,
                    );
                }
                await this.scmClient.updateUser(req.TARGET_USER_ID, {
                    USR_LOGIN: req.USER_LOGIN,
                    USR_NAME: req.USER_NAME,
                    USR_EMAIL: req.USER_EMAIL,
                    VND_CODE: req.VND_CODE,
                    USR_STATUS: mapStatusLabelToScmInt(req.USER_STATUS),
                    PROD_ID: req.USER_ROLE || null,
                });
            } else if (req.ACTION_TYPE === VendorUserActionType.DELETE) {
                if (!req.TARGET_USER_ID) {
                    throw new Error(
                        `Missing TARGET_USER_ID on DELETE request #${req.ID}`,
                    );
                }
                // Soft Delete / Deactivate (USR_STATUS = 2)
                await this.scmClient.deactivateUser(req.TARGET_USER_ID);
            }

            return await this.repo.saveRequest({
                ...req,
                TARGET_USER_ID: targetUserId,
                STATUS: VendorUserRequestStatus.APPROVED,
                APPROVED_BY: req.APPROVED_BY || actorEmpno || null,
                APPROVED_AT: req.APPROVED_AT || now,
                SYNCED_AT: now,
                SYNC_ERROR: null,
            });
        } catch (err: any) {
            const msg = String(err?.message || err || 'Unknown SCM sync error').slice(
                0,
                950,
            );
            this.logger.error(
                `Failed to sync approved PUR-VUSR request #${req.ID} to backend-scm: ${msg}`,
            );
            return await this.repo.saveRequest({
                ...req,
                STATUS: VendorUserRequestStatus.SYNC_FAILED,
                APPROVED_BY: req.APPROVED_BY || actorEmpno || null,
                APPROVED_AT: req.APPROVED_AT || now,
                SYNC_ERROR: msg,
            });
        }
    }

    /**
     * Called inside DoactionFlowService.doAction() within @UseTransaction('mitsuConnection').
     */
    async onFlowAction(payload: PurVusrFlowActionHookPayload): Promise<void> {
        const req = await this.repo.findByFormKey(payload.form);
        if (!req) {
            return; // Not a PUR-VUSR form
        }

        const formRow = await this.repo.findFormRow(payload.form);
        if (!formRow) {
            return;
        }

        if (formRow.CST === '2') {
            // Final approval complete -> sync to backend-scm master USERS table
            await this.applyApprovedRequestToMaster(req, payload.actorEmpno);
            return;
        }

        if (formRow.CST === '3') {
            // Rejected -> mark request rejected without touching master
            await this.repo.saveRequest({
                ...req,
                STATUS: VendorUserRequestStatus.REJECTED,
                APPROVED_BY: payload.actorEmpno,
                APPROVED_AT: new Date(),
            });
        }
    }
}
