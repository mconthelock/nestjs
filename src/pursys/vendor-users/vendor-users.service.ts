import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { FormCreateService } from 'src/webform/form/create-form.service';
import {
    VendorUserActionType,
    VendorUserRequest,
    VendorUserRequestStatus,
} from 'src/common/Entities/pursys/table/VENDOR_USER_REQUESTS.entity';
import {
    CreateVendorUserRequestDto,
    DeleteVendorUserRequestDto,
    SearchVendorUserRequestsDto,
    SearchVendorUsersDto,
    UpdateVendorUserRequestDto,
    VendorUserFormKeyDto,
} from './dto/vendor-users.dto';
import { PurVusrFlowHookService } from './pur-vusr-flow-hook.service';
import { ScmMasterUser, ScmUsersClientService } from './scm-users-client.service';
import {
    VendorUsersRepository,
    VendorUserWebformKey,
} from './vendor-users.repository';

export const PUR_VUSR_VANAME = 'PUR-VUSR';

@Injectable()
export class VendorUsersService {
    constructor(
        private readonly repo: VendorUsersRepository,
        private readonly scmClient: ScmUsersClientService,
        private readonly formCreateService: FormCreateService,
        private readonly flowHookService: PurVusrFlowHookService,
    ) {}

    private buildFormUrl(
        baseUrl: string | null | undefined,
        key: VendorUserWebformKey,
    ): string {
        const page =
            baseUrl || 'http://localhost/form/purform/PUR-VUSR/form/main';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${key.NFRMNO}&orgNo=${key.VORGNO}&y=${key.CYEAR}&y2=${key.CYEAR2}&runNo=${key.NRUNNO}`;
    }

    private formatFormNo(key: VendorUserWebformKey): string {
        return `${PUR_VUSR_VANAME}-${key.CYEAR2}-${String(key.NRUNNO).padStart(4, '0')}`;
    }

    private mapScmStatusToLabel(status?: number | null): string {
        if (status === 1) return 'ACTIVE';
        if (status === 0) return 'PENDING';
        return 'INACTIVE';
    }

    private mapScmUserToFrontendRow(
        u: ScmMasterUser,
        pendingReq?: VendorUserRequest | null,
        formBaseUrl?: string | null,
    ) {
        return {
            USER_ID: u.USR_ID,
            USER_NAME: u.USR_NAME,
            USER_LOGIN: u.USR_LOGIN,
            USER_EMAIL: u.USR_EMAIL,
            USER_PHONE: '',
            VND_CODE: u.VND_CODE || (u.VENDORS ? String(u.VENDORS) : ''),
            VND_NAME: u.VND_NAME || '',
            USER_ROLE: u.PROD_ID || '',
            USER_POSITION: u.PROD_ID || '',
            USER_DEPT: '',
            USER_STATUS: this.mapScmStatusToLabel(u.USR_STATUS),
            SCM_STATUS: u.USR_STATUS,
            LAST_LOGIN: u.USR_LASTLOGIN,
            REGIST_DATE: u.USR_REGISTDATE,
            PENDING_REQUEST: pendingReq
                ? this.serializeRequest(pendingReq, formBaseUrl)
                : null,
        };
    }

    private serializeRequest(
        req: VendorUserRequest,
        formBaseUrl?: string | null,
    ) {
        const formKey: VendorUserWebformKey | null =
            req.NFRMNO && req.VORGNO && req.CYEAR && req.CYEAR2 && req.NRUNNO
                ? {
                      NFRMNO: req.NFRMNO,
                      VORGNO: req.VORGNO,
                      CYEAR: req.CYEAR,
                      CYEAR2: req.CYEAR2,
                      NRUNNO: req.NRUNNO,
                  }
                : null;

        let beforeData: any = null;
        let afterData: any = null;
        try {
            beforeData = req.BEFORE_SNAPSHOT
                ? JSON.parse(req.BEFORE_SNAPSHOT)
                : null;
        } catch {
            beforeData = null;
        }
        try {
            afterData = req.AFTER_SNAPSHOT
                ? JSON.parse(req.AFTER_SNAPSHOT)
                : null;
        } catch {
            afterData = null;
        }

        return {
            ...req,
            BEFORE_DATA: beforeData,
            AFTER_DATA: afterData,
            FORM_KEY: formKey,
            FORM_URL: formKey ? this.buildFormUrl(formBaseUrl, formKey) : null,
        };
    }

    private async createWebformForRequest(
        requesterEmpno: string,
        remark: string,
        ip: string,
    ): Promise<{
        formKey: VendorUserWebformKey;
        formNo: string;
        formUrl: string;
    }> {
        const mst = await this.repo.findFormMaster(PUR_VUSR_VANAME);
        if (!mst) {
            throw new NotFoundException(
                `Form master '${PUR_VUSR_VANAME}' not found in WEBFORM.FORMMST. กรุณารัน migration เพื่อตั้งค่าฟอร์ม ${PUR_VUSR_VANAME}`,
            );
        }

        const createRes: any = await this.formCreateService.create(
            {
                NFRMNO: mst.NNO,
                VORGNO: mst.VORGNO,
                CYEAR: mst.CYEAR,
                REQBY: requesterEmpno,
                INPUTBY: requesterEmpno,
                REMARK: remark || '',
            },
            ip,
        );

        if (!createRes?.status || !createRes?.message?.runno) {
            throw new BadRequestException(
                createRes?.message?.message ||
                    createRes?.message ||
                    `Failed to create ${PUR_VUSR_VANAME} approval form`,
            );
        }

        const formKey: VendorUserWebformKey = {
            NFRMNO: Number(createRes.message.formtype ?? mst.NNO),
            VORGNO: String(createRes.message.owner ?? mst.VORGNO).trim(),
            CYEAR: String(createRes.message.cyear ?? mst.CYEAR).trim(),
            CYEAR2: String(createRes.message.cyear2).trim(),
            NRUNNO: Number(createRes.message.runno),
        };

        return {
            formKey,
            formNo: this.formatFormNo(formKey),
            formUrl: this.buildFormUrl(mst.VFORMPAGE, formKey),
        };
    }

    /**
     * List master vendor users from backend-scm USERS table + attach active pending approval requests.
     */
    async searchUsers(dto: SearchVendorUsersDto = {}) {
        const scmFilter: Record<string, any> = {};
        if (dto.search) scmFilter.search = dto.search;
        if (dto.VND_CODE || dto.vendorCode) {
            scmFilter.vendorCode = dto.VND_CODE || dto.vendorCode;
        }
        if (dto.status !== undefined && dto.status !== '') {
            scmFilter.status = Number(dto.status);
        }

        const [scmUsers, pendingRequests, mst] = await Promise.all([
            this.scmClient.searchUsers(scmFilter),
            this.repo.findAllPending(),
            this.repo.findFormMaster(PUR_VUSR_VANAME),
        ]);

        const pendingByTargetId = new Map<number, VendorUserRequest>();
        for (const req of pendingRequests) {
            if (req.TARGET_USER_ID && !pendingByTargetId.has(req.TARGET_USER_ID)) {
                pendingByTargetId.set(req.TARGET_USER_ID, req);
            }
        }

        return scmUsers.map((u) =>
            this.mapScmUserToFrontendRow(
                u,
                pendingByTargetId.get(u.USR_ID) || null,
                mst?.VFORMPAGE,
            ),
        );
    }

    /**
     * List approval change requests (CREATE / UPDATE / DELETE).
     */
    async searchRequests(dto: SearchVendorUserRequestsDto = {}) {
        const [rows, mst] = await Promise.all([
            this.repo.searchRequests(dto),
            this.repo.findFormMaster(PUR_VUSR_VANAME),
        ]);
        return rows.map((r) => this.serializeRequest(r, mst?.VFORMPAGE));
    }

    /**
     * Fetch request detail + Webform FLOW state for /form/purform/PUR-VUSR/form/main
     */
    async getRequestByFormKey(dto: VendorUserFormKeyDto) {
        const key: VendorUserWebformKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const req = await this.repo.findByFormKey(key);
        if (!req) {
            throw new NotFoundException(
                `PUR-VUSR request not found for form ${key.NFRMNO}-${key.VORGNO}-${key.CYEAR}-${key.CYEAR2}-${key.NRUNNO}`,
            );
        }

        const [formRow, flowRows, mst] = await Promise.all([
            this.repo.findFormRow(key),
            this.repo.findFlowRows(key),
            this.repo.findFormMaster(PUR_VUSR_VANAME),
        ]);

        const empno = String(dto.EMPNO || '').trim();
        const readySteps = flowRows.filter((f) => String(f.CSTEPST) === '3');
        const canApprove =
            Boolean(empno) &&
            formRow?.CST === '1' &&
            readySteps.some(
                (s) =>
                    String(s.VAPVNO || '').trim() === empno ||
                    String(s.VREPNO || '').trim() === empno,
            );

        return {
            request: this.serializeRequest(req, mst?.VFORMPAGE),
            form: formRow,
            flow: flowRows,
            permissions: {
                canApprove,
            },
        };
    }

    /**
     * Submit CREATE request -> creates PUR-VUSR Webform -> master USERS updated only after final approval.
     */
    async submitCreateRequest(dto: CreateVendorUserRequestDto, ip: string) {
        const login = dto.USER_LOGIN.trim();
        const existingPending = await this.repo.findPendingByLogin(login);
        if (existingPending) {
            throw new ConflictException(
                `มีคำขออนุมัติที่รอดำเนินการอยู่แล้วสำหรับ Login '${login}' (${existingPending.FORM_NO || `#${existingPending.ID}`})`,
            );
        }

        const afterSnapshot = {
            VND_CODE: dto.VND_CODE.trim(),
            VND_NAME: dto.VND_NAME?.trim() || null,
            USER_NAME: dto.USER_NAME.trim(),
            USER_LOGIN: login,
            USER_EMAIL: dto.USER_EMAIL.trim(),
            USER_PHONE: dto.USER_PHONE?.trim() || null,
            USER_ROLE: dto.USER_ROLE?.trim() || null,
            USER_STATUS: 'ACTIVE',
        };

        const { formKey, formNo, formUrl } = await this.createWebformForRequest(
            dto.REQUESTER_EMPNO.trim(),
            dto.REMARK?.trim() || `Create Vendor User: ${login} (${dto.VND_CODE.trim()})`,
            ip,
        );

        const saved = await this.repo.saveRequest({
            ACTION_TYPE: VendorUserActionType.CREATE,
            STATUS: VendorUserRequestStatus.PENDING_APPROVAL,
            TARGET_USER_ID: null,
            VND_CODE: afterSnapshot.VND_CODE,
            VND_NAME: afterSnapshot.VND_NAME,
            USER_NAME: afterSnapshot.USER_NAME,
            USER_LOGIN: afterSnapshot.USER_LOGIN,
            USER_EMAIL: afterSnapshot.USER_EMAIL,
            USER_PHONE: afterSnapshot.USER_PHONE,
            USER_ROLE: afterSnapshot.USER_ROLE,
            USER_STATUS: afterSnapshot.USER_STATUS,
            BEFORE_SNAPSHOT: null,
            AFTER_SNAPSHOT: JSON.stringify(afterSnapshot),
            REMARK: dto.REMARK?.trim() || null,
            REQUESTER_EMPNO: dto.REQUESTER_EMPNO.trim(),
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
            FORM_NO: formNo,
        });

        return {
            request: this.serializeRequest(saved),
            formKey,
            formNo,
            formUrl,
            message: `ส่งคำขอเพิ่มบัญชีผู้ใช้งานคู่ค้า (${formNo}) เข้าสู่ขั้นตอนอนุมัติแล้ว`,
        };
    }

    /**
     * Submit UPDATE request -> snapshots current master user -> creates PUR-VUSR Webform.
     */
    async submitUpdateRequest(
        targetUserId: number,
        dto: UpdateVendorUserRequestDto,
        ip: string,
    ) {
        const existingPending =
            await this.repo.findPendingByTargetUserId(targetUserId);
        if (existingPending) {
            throw new ConflictException(
                `บัญชีนี้มีคำขอแก้ไขที่รออนุมัติอยู่แล้ว (${existingPending.FORM_NO || `#${existingPending.ID}`})`,
            );
        }

        const currentUser = await this.scmClient.getUserById(targetUserId);
        const beforeSnapshot = {
            USER_ID: currentUser.USR_ID,
            VND_CODE:
                currentUser.VND_CODE ||
                (currentUser.VENDORS ? String(currentUser.VENDORS) : ''),
            VND_NAME: currentUser.VND_NAME || null,
            USER_NAME: currentUser.USR_NAME,
            USER_LOGIN: currentUser.USR_LOGIN,
            USER_EMAIL: currentUser.USR_EMAIL,
            USER_ROLE: currentUser.PROD_ID || null,
            USER_STATUS: this.mapScmStatusToLabel(currentUser.USR_STATUS),
        };

        const afterSnapshot = {
            USER_ID: currentUser.USR_ID,
            VND_CODE: dto.VND_CODE?.trim() ?? beforeSnapshot.VND_CODE,
            VND_NAME: dto.VND_NAME?.trim() ?? beforeSnapshot.VND_NAME,
            USER_NAME: dto.USER_NAME?.trim() ?? beforeSnapshot.USER_NAME,
            USER_LOGIN: dto.USER_LOGIN?.trim() ?? beforeSnapshot.USER_LOGIN,
            USER_EMAIL: dto.USER_EMAIL?.trim() ?? beforeSnapshot.USER_EMAIL,
            USER_PHONE: dto.USER_PHONE?.trim() || null,
            USER_ROLE:
                dto.USER_ROLE !== undefined
                    ? dto.USER_ROLE.trim() || null
                    : beforeSnapshot.USER_ROLE,
            USER_STATUS: dto.USER_STATUS?.trim() || beforeSnapshot.USER_STATUS,
        };

        const { formKey, formNo, formUrl } = await this.createWebformForRequest(
            dto.REQUESTER_EMPNO.trim(),
            dto.REMARK?.trim() ||
                `Update Vendor User: ${afterSnapshot.USER_LOGIN} (${afterSnapshot.VND_CODE})`,
            ip,
        );

        const saved = await this.repo.saveRequest({
            ACTION_TYPE: VendorUserActionType.UPDATE,
            STATUS: VendorUserRequestStatus.PENDING_APPROVAL,
            TARGET_USER_ID: targetUserId,
            VND_CODE: afterSnapshot.VND_CODE,
            VND_NAME: afterSnapshot.VND_NAME,
            USER_NAME: afterSnapshot.USER_NAME,
            USER_LOGIN: afterSnapshot.USER_LOGIN,
            USER_EMAIL: afterSnapshot.USER_EMAIL,
            USER_PHONE: afterSnapshot.USER_PHONE,
            USER_ROLE: afterSnapshot.USER_ROLE,
            USER_STATUS: afterSnapshot.USER_STATUS,
            BEFORE_SNAPSHOT: JSON.stringify(beforeSnapshot),
            AFTER_SNAPSHOT: JSON.stringify(afterSnapshot),
            REMARK: dto.REMARK?.trim() || null,
            REQUESTER_EMPNO: dto.REQUESTER_EMPNO.trim(),
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
            FORM_NO: formNo,
        });

        return {
            request: this.serializeRequest(saved),
            formKey,
            formNo,
            formUrl,
            message: `ส่งคำขอแก้ไขบัญชีผู้ใช้งานคู่ค้า (${formNo}) เข้าสู่ขั้นตอนอนุมัติแล้ว`,
        };
    }

    /**
     * Submit DELETE (Soft Delete / Deactivate) request -> creates PUR-VUSR Webform.
     */
    async submitDeleteRequest(
        targetUserId: number,
        dto: DeleteVendorUserRequestDto,
        ip: string,
    ) {
        const existingPending =
            await this.repo.findPendingByTargetUserId(targetUserId);
        if (existingPending) {
            throw new ConflictException(
                `บัญชีนี้มีคำขอที่รออนุมัติอยู่แล้ว (${existingPending.FORM_NO || `#${existingPending.ID}`})`,
            );
        }

        const currentUser = await this.scmClient.getUserById(targetUserId);
        const beforeSnapshot = {
            USER_ID: currentUser.USR_ID,
            VND_CODE:
                currentUser.VND_CODE ||
                (currentUser.VENDORS ? String(currentUser.VENDORS) : ''),
            VND_NAME: currentUser.VND_NAME || null,
            USER_NAME: currentUser.USR_NAME,
            USER_LOGIN: currentUser.USR_LOGIN,
            USER_EMAIL: currentUser.USR_EMAIL,
            USER_ROLE: currentUser.PROD_ID || null,
            USER_STATUS: this.mapScmStatusToLabel(currentUser.USR_STATUS),
        };

        const afterSnapshot = {
            ...beforeSnapshot,
            USER_STATUS: 'INACTIVE',
        };

        const { formKey, formNo, formUrl } = await this.createWebformForRequest(
            dto.REQUESTER_EMPNO.trim(),
            dto.REMARK?.trim() ||
                `Deactivate Vendor User: ${beforeSnapshot.USER_LOGIN} (${beforeSnapshot.VND_CODE})`,
            ip,
        );

        const saved = await this.repo.saveRequest({
            ACTION_TYPE: VendorUserActionType.DELETE,
            STATUS: VendorUserRequestStatus.PENDING_APPROVAL,
            TARGET_USER_ID: targetUserId,
            VND_CODE: beforeSnapshot.VND_CODE,
            VND_NAME: beforeSnapshot.VND_NAME,
            USER_NAME: beforeSnapshot.USER_NAME,
            USER_LOGIN: beforeSnapshot.USER_LOGIN,
            USER_EMAIL: beforeSnapshot.USER_EMAIL,
            USER_PHONE: null,
            USER_ROLE: beforeSnapshot.USER_ROLE,
            USER_STATUS: 'INACTIVE',
            BEFORE_SNAPSHOT: JSON.stringify(beforeSnapshot),
            AFTER_SNAPSHOT: JSON.stringify(afterSnapshot),
            REMARK: dto.REMARK?.trim() || null,
            REQUESTER_EMPNO: dto.REQUESTER_EMPNO.trim(),
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
            FORM_NO: formNo,
        });

        return {
            request: this.serializeRequest(saved),
            formKey,
            formNo,
            formUrl,
            message: `ส่งคำขอลบ/ระงับบัญชีผู้ใช้งานคู่ค้า (${formNo}) เข้าสู่ขั้นตอนอนุมัติแล้ว`,
        };
    }

    async resetPassword(targetUserId: number) {
        return this.scmClient.resetPassword(targetUserId);
    }

    async retrySync(requestId: number) {
        const req = await this.repo.findRequestById(requestId);
        if (!req) {
            throw new NotFoundException(
                `Vendor user request #${requestId} not found`,
            );
        }
        if (req.STATUS !== VendorUserRequestStatus.SYNC_FAILED) {
            throw new BadRequestException(
                `Request #${requestId} is in status '${req.STATUS}', only SYNC_FAILED can be retried`,
            );
        }
        const updated =
            await this.flowHookService.applyApprovedRequestToMaster(req);
        return this.serializeRequest(updated);
    }
}
