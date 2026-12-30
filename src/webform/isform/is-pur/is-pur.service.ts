import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { MailService } from 'src/common/services/mail/mail.service';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { ISPUR_REQUEST } from 'src/common/Entities/webform/table/ISPUR_REQUEST.entity';
import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsPurRepository, SpecialPermissionInput } from './is-pur.repository';
import {
    ApproveProvisionIsPurDto,
    CreateIsPurDto,
    SearchIsPurDto,
} from './dto/is-pur.dto';

export const PROCUREMENT_PROGRAM_ID = Number(process.env.PROCUREMENT_APP_ID || 35);
const PROCUREMENT_SYSTEM_URL =
    process.env.PROCUREMENT_URL ||
    'https://amecweb.mitsubishielevatorasia.co.th/procurement';

@Injectable()
export class IsPurService {
    private readonly logger = new Logger(IsPurService.name);

    constructor(
        private readonly repo: IsPurRepository,
        private readonly formCreateService: FormCreateService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly mailService: MailService,
    ) {}

    async getMeta(empNo?: string) {
        const program = PROCUREMENT_PROGRAM_ID;
        const trimmedEmpNo = String(empNo ?? '').trim();

        const [groups, permissions, groupPermissions, appUser, userOverrides] =
            await Promise.all([
                this.repo.findActiveGroups(program),
                this.repo.findActivePermissionMasters(program),
                this.repo.findAllGroupPermissions(program),
                trimmedEmpNo
                    ? this.repo.findAppUser(program, trimmedEmpNo)
                    : Promise.resolve(null),
                trimmedEmpNo
                    ? this.repo.findUserOverrides(program, trimmedEmpNo)
                    : Promise.resolve([]),
            ]);

        return {
            program,
            groups,
            permissions,
            groupPermissions,
            currentUserAccess: trimmedEmpNo
                ? {
                      empNo: trimmedEmpNo,
                      exists: Boolean(appUser),
                      groupId: appUser ? Number(appUser.USERS_GROUP) : null,
                      status: appUser?.USERS_STATUS ?? null,
                      overrides: userOverrides,
                  }
                : null,
        };
    }

    async search(q: SearchIsPurDto) {
        const rows = await this.repo.searchRequests(q);
        if (rows.length === 0) return rows;

        const formKeys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const program = Number(rows[0].PROGRAM || PROCUREMENT_PROGRAM_ID);
        const [permissions, flows, groups] = await Promise.all([
            this.repo.findPermissionsByFormKeys(formKeys),
            this.repo.findFlowsByFormKeys(formKeys),
            this.repo.findAllGroups(program),
        ]);

        const empNos = rows.flatMap((r) => [r.TARGET_EMPNO, r.PROVISIONED_BY, r.REQ_PIC]);
        const userMap = await this.repo.findUsersByEmpNos(empNos);
        const groupMap = new Map(groups.map((g) => [Number(g.GROUP_ID), g]));

        const permsByKey = groupByFormKey(permissions);
        const flowsByKey = groupByFormKey(flows);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            row.permissions = permsByKey.get(key) ?? [];
            row.targetUser = lookupUser(userMap, row.TARGET_EMPNO);
            row.provisionedUser = lookupUser(userMap, row.PROVISIONED_BY);
            row.group = groupMap.get(Number(row.GROUP_ID)) ?? null;
            row.currentGroup =
                row.CURRENT_GROUP_ID !== null && row.CURRENT_GROUP_ID !== undefined
                    ? (groupMap.get(Number(row.CURRENT_GROUP_ID)) ?? null)
                    : null;
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
        }

        return rows;
    }

    private normalizePermissions(
        items?: SpecialPermissionInput[],
    ): SpecialPermissionInput[] {
        if (!Array.isArray(items)) return [];
        return items
            .filter((item) => Boolean(item && String(item.PERM_KEY ?? '').trim()))
            .map((item) => ({
                PERM_KEY: String(item.PERM_KEY).trim(),
                EFFECT: item.EFFECT === 'DENY' ? 'DENY' : 'ALLOW',
                DATA_SCOPE:
                    item.EFFECT === 'DENY' ? null : (item.DATA_SCOPE ?? 'DEPT'),
                REMARK: item.REMARK ? String(item.REMARK).trim() : null,
            }));
    }

    private async buildRequestEntityData(
        form: FormDto,
        dto: CreateIsPurDto,
    ): Promise<Partial<ISPUR_REQUEST>> {
        const isDraft = String(dto.DRAFT ?? '') === '1';
        const program = Number(dto.PROGRAM || PROCUREMENT_PROGRAM_ID);
        const targetEmpNo = String(dto.TARGET_EMPNO || dto.REQBY || dto.INPUTBY || '').trim();

        let currentGroupId =
            dto.CURRENT_GROUP_ID !== undefined ? dto.CURRENT_GROUP_ID : null;
        let reqType = Number(dto.REQ_TYPE || 0);

        if (!reqType || currentGroupId === null) {
            const existing = await this.repo.findAppUser(program, targetEmpNo);
            if (existing) {
                currentGroupId = Number(existing.USERS_GROUP);
                if (!reqType) reqType = 2;
            } else {
                if (!reqType) reqType = 1;
            }
        }

        return {
            ...form,
            PROGRAM: program,
            REQ_TYPE: reqType,
            STATUS: isDraft ? 0 : Number(dto.STATUS ?? 1),
            TARGET_EMPNO: targetEmpNo,
            CURRENT_GROUP_ID: currentGroupId,
            GROUP_ID: Number(dto.GROUP_ID),
            REASON: dto.REASON !== undefined ? String(dto.REASON).trim() || null : null,
            REQ_ORG: dto.REQ_ORG ? String(dto.REQ_ORG).trim() : null,
            REQ_PIC: String(dto.REQ_PIC || dto.REQBY || dto.INPUTBY || '').trim() || null,
            REQ_DATE: new Date(),
        };
    }

    async create(ip: string, dto: CreateIsPurDto) {
        const { REQBY, INPUTBY, DRAFT, REMARK, VREMARK } = dto;
        const createForm = await this.formCreateService.create(
            {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                REQBY,
                INPUTBY,
                REMARK: REMARK ?? VREMARK,
                ...(DRAFT !== undefined && { DRAFT }),
            },
            ip,
        );

        if (!createForm.status) {
            throw new BadRequestException(
                createForm.message?.message || 'Failed to create Webflow form',
            );
        }

        const form: FormDto = {
            NFRMNO: createForm.data.NFRMNO,
            VORGNO: createForm.data.VORGNO,
            CYEAR: createForm.data.CYEAR,
            CYEAR2: createForm.data.CYEAR2,
            NRUNNO: createForm.data.NRUNNO,
        };

        const requestData = await this.buildRequestEntityData(form, dto);
        await this.repo.saveRequest(requestData);
        await this.repo.replaceRequestPermissions(
            form,
            this.normalizePermissions(dto.PERMISSIONS),
        );

        const result = await this.search(form);
        return result.length > 0 ? result : [form];
    }

    async update(ip: string, dto: CreateIsPurDto) {
        if (!dto.CYEAR2 || !dto.NRUNNO) {
            throw new BadRequestException(
                'CYEAR2 and NRUNNO are required to update draft form',
            );
        }

        const { REQBY, INPUTBY, DRAFT, REMARK, VREMARK } = dto;
        const form: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const requestData = await this.buildRequestEntityData(form, dto);
        await this.repo.saveRequest(requestData);
        await this.repo.replaceRequestPermissions(
            form,
            this.normalizePermissions(dto.PERMISSIONS),
        );

        if (String(DRAFT ?? '') !== '1') {
            const actionResult = await this.doactionFlowService.doAction(
                {
                    ...form,
                    ACTION: 'approve',
                    EMPNO: REQBY || INPUTBY,
                    REMARK: REMARK ?? VREMARK ?? '',
                },
                ip,
            );
            if (!actionResult.status) {
                throw new BadRequestException(actionResult.message);
            }
        }

        const result = await this.search(form);
        return result.length > 0 ? result : [form];
    }

    /**
     * Step CEXTDATA = '01' approval:
     * 1. Verifies the caller is the active approver on step CEXTDATA = '01'.
     * 2. Optionally persists approver adjustments to GROUP_ID / PERMISSIONS.
     * 3. Adds or updates DOCINV.APP_USERS (IT Admin user group membership).
     * 4. Upserts DOCINV.APP_PERMISSIONS_USER (IT Admin Tab 3 special permissions).
     * 5. Executes Webflow doAction('approve') within the same transaction.
     * 6. Sends an email notification to the user.
     */
    async approveAndProvision(ip: string, dto: ApproveProvisionIsPurDto) {
        const form: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const approverEmpNo = String(dto.EMPNO ?? '').trim();
        if (!approverEmpNo) {
            throw new BadRequestException('Approver EMPNO is required');
        }

        const request = await this.repo.findOneRequest(form);
        if (!request) {
            throw new NotFoundException('IS-PUR request not found');
        }

        const flows = await this.repo.findFlowsByFormKeys([form]);
        const activeStep = flows.find((f) => String(f.CSTEPST ?? '').trim() === '3');
        if (!activeStep || String(activeStep.CEXTDATA ?? '').trim() !== '01') {
            throw new ForbiddenException(
                'This form is not currently waiting for CEXTDATA = 01 approval',
            );
        }

        const isAuthorizedApprover =
            String(activeStep.VAPVNO ?? '').trim() === approverEmpNo ||
            String(activeStep.VREPNO ?? '').trim() === approverEmpNo;
        if (!isAuthorizedApprover) {
            throw new ForbiddenException(
                `Employee ${approverEmpNo} is not authorized to approve step CEXTDATA = 01`,
            );
        }

        const program = Number(request.PROGRAM || PROCUREMENT_PROGRAM_ID);
        const groupId =
            dto.GROUP_ID !== undefined && dto.GROUP_ID !== null
                ? Number(dto.GROUP_ID)
                : Number(request.GROUP_ID);

        if (!Number.isFinite(groupId) || groupId <= 0) {
            throw new BadRequestException('Valid GROUP_ID is required');
        }

        let permissions: SpecialPermissionInput[];
        if (Array.isArray(dto.PERMISSIONS)) {
            const normalized = this.normalizePermissions(dto.PERMISSIONS);
            await this.repo.replaceRequestPermissions(form, normalized);
            permissions = normalized;
        } else {
            const existingPerms = await this.repo.findPermissionsByFormKeys([form]);
            permissions = existingPerms.map((p) => ({
                PERM_KEY: p.PERM_KEY,
                EFFECT: p.EFFECT,
                DATA_SCOPE: p.DATA_SCOPE,
                REMARK: p.REMARK,
            }));
        }

        // 1. Add or update user in DOCINV.APP_USERS
        const { action: provisionAction } = await this.repo.upsertAppUser(
            program,
            request.TARGET_EMPNO,
            groupId,
        );

        // 2. Apply special permissions (Tab 3) in DOCINV.APP_PERMISSIONS_USER
        if (permissions.length > 0) {
            await this.repo.upsertUserPermissionOverrides(
                program,
                request.TARGET_EMPNO,
                permissions,
                approverEmpNo,
            );
        }

        // 3. Update ISPUR_REQUEST provisioning metadata
        const now = new Date();
        request.GROUP_ID = groupId;
        request.STATUS = 2;
        request.PROVISIONED_BY = approverEmpNo;
        request.PROVISIONED_AT = now;
        request.PROVISION_ACTION = provisionAction;
        await this.repo.saveRequest(request);

        // 4. Advance Webflow step
        const actionResult = await this.doactionFlowService.doAction(
            {
                ...form,
                ACTION: 'approve',
                EMPNO: approverEmpNo,
                REMARK: dto.REMARK ?? '',
            },
            ip,
        );
        if (!actionResult.status) {
            throw new BadRequestException(
                actionResult.message || 'Webflow approval failed',
            );
        }

        // 5. Send email notification to target user (non-blocking for transaction commit)
        const mailResult = await this.sendApprovalNotification({
            form,
            request,
            groupId,
            permissions,
            provisionAction,
            approverEmpNo,
            approvedAt: now,
        });

        const updatedRows = await this.search(form);
        return {
            status: true,
            provisionAction,
            mailSent: mailResult.sent,
            mailError: mailResult.error,
            data: updatedRows[0] ?? null,
        };
    }

    private formatFormNo(request: ISPUR_REQUEST): string {
        const prefix = request.form?.formmst?.VANAME || 'IS-PUR';
        const yy = String(request.CYEAR2 || '').slice(-2);
        const runNo = String(request.NRUNNO || '').padStart(6, '0');
        return `${prefix}${yy}-${runNo}`;
    }

    private async sendApprovalNotification(params: {
        form: FormDto;
        request: ISPUR_REQUEST;
        groupId: number;
        permissions: SpecialPermissionInput[];
        provisionAction: 'CREATED' | 'UPDATED';
        approverEmpNo: string;
        approvedAt: Date;
    }): Promise<{ sent: boolean; error?: string }> {
        try {
            const {
                form,
                request,
                groupId,
                permissions,
                provisionAction,
                approverEmpNo,
                approvedAt,
            } = params;

            const program = Number(request.PROGRAM || PROCUREMENT_PROGRAM_ID);
            const [userMap, groups] = await Promise.all([
                this.repo.findUsersByEmpNos([
                    request.TARGET_EMPNO,
                    request.REQ_PIC,
                    approverEmpNo,
                ]),
                this.repo.findAllGroups(program),
            ]);

            const targetUser = lookupUser(userMap, request.TARGET_EMPNO);
            const requesterUser = lookupUser(userMap, request.REQ_PIC);
            const approverUser = lookupUser(userMap, approverEmpNo);
            const group = groups.find((g) => Number(g.GROUP_ID) === Number(groupId));

            const toEmail = String(targetUser?.SRECMAIL ?? '').trim();
            if (!toEmail) {
                this.logger.warn(
                    `No email found for target user ${request.TARGET_EMPNO}; skipping IS-PUR notification email`,
                );
                return { sent: false, error: 'Target user email not found' };
            }

            const requesterEmail = String(requesterUser?.SRECMAIL ?? '').trim();
            const cc =
                requesterEmail && requesterEmail.toLowerCase() !== toEmail.toLowerCase()
                    ? [requesterEmail]
                    : undefined;

            const formNo = this.formatFormNo(request);
            const groupName = group
                ? `${group.GROUP_CODE ? `[${group.GROUP_CODE}] ` : ''}${group.GROUP_DESC}`
                : `Group #${groupId}`;
            const actionLabel =
                provisionAction === 'CREATED'
                    ? 'เพิ่มสิทธิ์ผู้ใช้งานใหม่ (New User)'
                    : 'อัปเดตกลุ่มและสิทธิ์ผู้ใช้งาน (Updated)';
            const approvedBy = approverUser?.SNAME
                ? `${approverEmpNo} - ${approverUser.SNAME}`
                : approverEmpNo;

            await this.mailService.sendMail({
                to: toEmail,
                cc,
                subject: `[Procurement] แจ้งอนุมัติสิทธิ์การใช้งานระบบ Procurement (${formNo})`,
                template: 'procurement/is-pur-approved',
                context: {
                    formNo,
                    empNo: request.TARGET_EMPNO,
                    userName: targetUser?.SNAME || request.TARGET_EMPNO,
                    actionLabel,
                    groupName,
                    approvedBy,
                    approvedAt: approvedAt.toISOString().slice(0, 16).replace('T', ' '),
                    hasPermissions: permissions.length > 0,
                    permissions: permissions.map((p) => ({
                        PERM_KEY: p.PERM_KEY,
                        EFFECT: p.EFFECT,
                        DATA_SCOPE: p.EFFECT === 'DENY' ? '-' : (p.DATA_SCOPE || 'DEPT'),
                        REMARK: p.REMARK || '-',
                    })),
                    systemUrl: PROCUREMENT_SYSTEM_URL,
                },
            });

            await this.repo.markMailSent(form, new Date());
            return { sent: true };
        } catch (err) {
            const message = err?.message || String(err);
            this.logger.error(
                `Failed to send IS-PUR approval email for ${params.request.TARGET_EMPNO}: ${message}`,
            );
            return { sent: false, error: message };
        }
    }
}
