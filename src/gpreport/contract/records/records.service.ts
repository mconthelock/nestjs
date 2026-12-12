import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { existsSync } from 'fs';
import { join } from 'path';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';
import { cleanupTmp, moveFileFromMulter } from 'src/common/utils/files.utils';
import { now as formatNow } from 'src/common/utils/dayjs.utils';
import { ContractRecordsRepository } from './records.repository';
import { CreateRecordDto } from './dto/create-record.dto';
import { UpdateRecordDto } from './dto/update-record.dto';
import { QueryRecordDto } from './dto/query-record.dto';
import { SoftDeleteRecordDto } from './dto/soft-delete-record.dto';
import { UploadAttachmentDto } from './dto/upload-attachment.dto';

const EXPIRING_SOON_DAYS = 60;

@Injectable()
export class RecordsService {
    constructor(private readonly repo: ContractRecordsRepository) {}

    private computeSignedStatus(
        endDate?: Date | null,
        isNoEndDate?: string,
        currentStatus?: string,
    ): string {
        if (currentStatus === 'TERMINATED') return 'TERMINATED';
        if (isNoEndDate === 'Y' || !endDate) return 'ACTIVE';

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const end = new Date(endDate);
        end.setHours(0, 0, 0, 0);

        const diffDays = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) return 'EXPIRED';
        if (diffDays <= EXPIRING_SOON_DAYS) return 'EXPIRING_SOON';
        return 'ACTIVE';
    }

    private computeContractTermText(
        startDate?: Date | null,
        endDate?: Date | null,
        isNoEndDate?: string,
    ): string | undefined {
        if (isNoEndDate === 'Y') return 'ไม่มีวันสิ้นสุด';
        if (!startDate || !endDate) return undefined;

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
            return undefined;
        }

        let years = end.getFullYear() - start.getFullYear();
        let months = end.getMonth() - start.getMonth();
        let days = end.getDate() - start.getDate();

        if (days < 0) {
            months -= 1;
            const prevMonthLastDay = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
            days += prevMonthLastDay;
        }
        if (months < 0) {
            years -= 1;
            months += 12;
        }

        const parts: string[] = [];
        if (years > 0) parts.push(`${years} ปี`);
        if (months > 0) parts.push(`${months} เดือน`);
        if (days > 0 || parts.length === 0) parts.push(`${days} วัน`);
        return parts.join(' ');
    }

    private buildSnapshot(record: CONTRACT_RECORD) {
        return {
            CONTRACT_ID: record.CONTRACT_ID,
            CONTRACT_NO: record.CONTRACT_NO,
            CONTRACT_NAME: record.CONTRACT_NAME,
            CONTRACT_TYPE_ID: record.CONTRACT_TYPE_ID,
            PARTY_ID: record.PARTY_ID,
            COMPANY_ROLE_ID: record.COMPANY_ROLE_ID,
            SIGNED_STATUS: record.SIGNED_STATUS,
            RECORD_STATUS: record.RECORD_STATUS,
            CONFIDENTIALITY_LEVEL: record.CONFIDENTIALITY_LEVEL,
            AUTH_SIGN_TYPE: record.AUTH_SIGN_TYPE,
            DELEGATE_NAME: record.DELEGATE_NAME,
            DELEGATE_POSITION: record.DELEGATE_POSITION,
            DELEGATE_DATE: record.DELEGATE_DATE,
            SIGNING_DATE: record.SIGNING_DATE,
            START_DATE: record.START_DATE,
            END_DATE: record.END_DATE,
            IS_NO_END_DATE: record.IS_NO_END_DATE,
            CONTRACT_TERM_TEXT: record.CONTRACT_TERM_TEXT,
            RENEWAL_TYPE: record.RENEWAL_TYPE,
            CONTRACT_VALUE: record.CONTRACT_VALUE,
            PAYMENT_TERMS: record.PAYMENT_TERMS,
            OWNER_EMPNO: record.OWNER_EMPNO,
            OWNER_NAME: record.OWNER_NAME,
            OWNER_SEC_CODE: record.OWNER_SEC_CODE,
            OWNER_DEPT_CODE: record.OWNER_DEPT_CODE,
            OWNER_DIV_CODE: record.OWNER_DIV_CODE,
            OWNER_ORG_NAME: record.OWNER_ORG_NAME,
            STORAGE_LOCATION: record.STORAGE_LOCATION,
            HAS_ELEC_COPY: record.HAS_ELEC_COPY,
            DESCRIPTION: record.DESCRIPTION,
        };
    }

    private formatFormRefNo(record: Partial<CONTRACT_RECORD>): string | undefined {
        if (!record.NFRMNO || !record.NRUNNO) return undefined;
        return [record.NFRMNO, record.VORGNO, record.CYEAR, record.CYEAR2, record.NRUNNO]
            .filter((v) => v !== undefined && v !== null && v !== '')
            .join('-');
    }

    private getAttachmentBaseDir(contractId: number): string {
        const root = process.env.AMEC_FILE_PATH
            ? join(process.env.AMEC_FILE_PATH, process.env.STATE || 'prod')
            : join(process.cwd(), 'public', 'uploads');
        return join(root, 'Form', 'GP', 'GPCNT', String(contractId));
    }

    async findAll(query?: QueryRecordDto) {
        return this.repo.findAll(query);
    }

    async search(filters: FiltersDto) {
        return this.repo.search(filters);
    }

    async findOne(id: number) {
        const record = await this.repo.findOneById(id);
        if (!record) {
            throw new NotFoundException(`Contract record #${id} not found`);
        }
        return record;
    }

    async create(createRecordDto: CreateRecordDto, loginUser?: string) {
        const { REMARK, ...dtoData } = createRecordDto;
        const now = new Date();

        const ownerInfo = dtoData.OWNER_EMPNO
            ? await this.repo.findOwnerInfo(dtoData.OWNER_EMPNO)
            : null;

        const ownerName = dtoData.OWNER_NAME ?? ownerInfo?.SNAME;
        const ownerSecCode = dtoData.OWNER_SEC_CODE ?? ownerInfo?.SSECCODE;
        const ownerDeptCode = dtoData.OWNER_DEPT_CODE ?? ownerInfo?.SDEPCODE;
        const ownerDivCode = dtoData.OWNER_DIV_CODE ?? ownerInfo?.SDIVCODE;
        const ownerOrgName =
            dtoData.OWNER_ORG_NAME ?? ownerInfo?.SSEC ?? ownerInfo?.SDEPT ?? ownerInfo?.SDIV;

        let contractNo = dtoData.CONTRACT_NO?.trim();
        if (contractNo) {
            const duplicate = await this.repo.findByContractNo(contractNo);
            if (duplicate) {
                throw new ConflictException(`Contract number "${contractNo}" already exists`);
            }
        } else {
            const divPrefix = ownerDivCode || ownerInfo?.SDIV || 'GEN';
            const runYear = (dtoData.APPROVED_AT ?? now).getFullYear();
            contractNo = await this.repo.generateNextContractNo(divPrefix, runYear);
        }

        const isNoEndDate = dtoData.IS_NO_END_DATE ?? (dtoData.END_DATE ? 'N' : 'N');
        const endDate = isNoEndDate === 'Y' ? null : dtoData.END_DATE;
        const signedStatus =
            dtoData.SIGNED_STATUS ?? this.computeSignedStatus(endDate, isNoEndDate);
        const contractTermText =
            dtoData.CONTRACT_TERM_TEXT ??
            this.computeContractTermText(dtoData.START_DATE, endDate, isNoEndDate);

        const saved = await this.repo.createAndSave({
            ...dtoData,
            CONTRACT_NO: contractNo,
            OWNER_NAME: ownerName,
            OWNER_SEC_CODE: ownerSecCode,
            OWNER_DEPT_CODE: ownerDeptCode,
            OWNER_DIV_CODE: ownerDivCode,
            OWNER_ORG_NAME: ownerOrgName,
            IS_NO_END_DATE: isNoEndDate,
            END_DATE: endDate,
            SIGNED_STATUS: signedStatus,
            CONTRACT_TERM_TEXT: contractTermText,
            RECORD_STATUS: dtoData.RECORD_STATUS ?? 'APPROVED',
            HAS_ELEC_COPY: dtoData.HAS_ELEC_COPY ?? 'N',
            APPROVED_BY: dtoData.APPROVED_BY ?? loginUser,
            APPROVED_AT: dtoData.APPROVED_AT ?? now,
            CREATED_BY: dtoData.CREATED_BY ?? loginUser,
            CREATED_AT: dtoData.CREATED_AT ?? now,
            UPDATED_BY: dtoData.UPDATED_BY ?? loginUser,
            UPDATED_AT: dtoData.UPDATED_AT ?? now,
        });

        await this.repo.createAuditLog({
            CONTRACT_ID: saved.CONTRACT_ID,
            FORM_REF_NO: this.formatFormRefNo(saved),
            MODULE_NAME: 'CONTRACT',
            ACTION_TYPE: saved.NFRMNO ? 'APPROVE' : 'ADMIN_CREATE',
            OLD_VALUE: null,
            NEW_VALUE: JSON.stringify(this.buildSnapshot(saved)),
            REMARK: REMARK ?? null,
            ACTION_BY: loginUser ?? saved.CREATED_BY,
            ACTION_AT: now,
        });

        return this.findOne(saved.CONTRACT_ID);
    }

    async update(id: number, updateRecordDto: UpdateRecordDto, loginUser?: string) {
        const record = await this.findOne(id);
        const oldSnapshot = this.buildSnapshot(record);
        const { REMARK, CONTRACT_NO, ...dtoData } = updateRecordDto;
        const now = new Date();

        // Preserve existing CONTRACT_NO per requirement (contract number never changes after approval)
        let ownerPatch: Partial<CONTRACT_RECORD> = {};
        if (dtoData.OWNER_EMPNO && dtoData.OWNER_EMPNO !== record.OWNER_EMPNO) {
            const ownerInfo = await this.repo.findOwnerInfo(dtoData.OWNER_EMPNO);
            if (ownerInfo) {
                ownerPatch = {
                    OWNER_NAME: dtoData.OWNER_NAME ?? ownerInfo.SNAME,
                    OWNER_SEC_CODE: dtoData.OWNER_SEC_CODE ?? ownerInfo.SSECCODE,
                    OWNER_DEPT_CODE: dtoData.OWNER_DEPT_CODE ?? ownerInfo.SDEPCODE,
                    OWNER_DIV_CODE: dtoData.OWNER_DIV_CODE ?? ownerInfo.SDIVCODE,
                    OWNER_ORG_NAME:
                        dtoData.OWNER_ORG_NAME ??
                        ownerInfo.SSEC ??
                        ownerInfo.SDEPT ??
                        ownerInfo.SDIV,
                };
            }
        }

        const nextIsNoEndDate = dtoData.IS_NO_END_DATE ?? record.IS_NO_END_DATE;
        const nextStartDate = dtoData.START_DATE ?? record.START_DATE;
        const nextEndDate =
            nextIsNoEndDate === 'Y'
                ? null
                : dtoData.END_DATE !== undefined
                  ? dtoData.END_DATE
                  : record.END_DATE;

        const datesChanged =
            dtoData.START_DATE !== undefined ||
            dtoData.END_DATE !== undefined ||
            dtoData.IS_NO_END_DATE !== undefined;

        const nextSignedStatus =
            dtoData.SIGNED_STATUS ??
            (datesChanged
                ? this.computeSignedStatus(nextEndDate, nextIsNoEndDate, record.SIGNED_STATUS)
                : record.SIGNED_STATUS);

        const nextTermText =
            dtoData.CONTRACT_TERM_TEXT ??
            (datesChanged
                ? this.computeContractTermText(nextStartDate, nextEndDate, nextIsNoEndDate)
                : record.CONTRACT_TERM_TEXT);

        Object.assign(record, dtoData, ownerPatch, {
            CONTRACT_NO: record.CONTRACT_NO || CONTRACT_NO,
            IS_NO_END_DATE: nextIsNoEndDate,
            END_DATE: nextEndDate,
            SIGNED_STATUS: nextSignedStatus,
            CONTRACT_TERM_TEXT: nextTermText,
            UPDATED_BY: dtoData.UPDATED_BY ?? loginUser ?? record.UPDATED_BY,
            UPDATED_AT: dtoData.UPDATED_AT ?? now,
        });

        const saved = await this.repo.save(record);

        await this.repo.createAuditLog({
            CONTRACT_ID: saved.CONTRACT_ID,
            FORM_REF_NO: this.formatFormRefNo(saved),
            MODULE_NAME: 'CONTRACT',
            ACTION_TYPE: 'ADMIN_EDIT',
            OLD_VALUE: JSON.stringify(oldSnapshot),
            NEW_VALUE: JSON.stringify(this.buildSnapshot(saved)),
            REMARK: REMARK ?? null,
            ACTION_BY: loginUser ?? saved.UPDATED_BY,
            ACTION_AT: now,
        });

        return this.findOne(saved.CONTRACT_ID);
    }

    async remove(id: number, dto?: SoftDeleteRecordDto, loginUser?: string) {
        const record = await this.findOne(id);
        const oldSnapshot = this.buildSnapshot(record);
        const now = new Date();
        const targetStatus = dto?.RECORD_STATUS ?? 'DELETED';

        record.RECORD_STATUS = targetStatus;
        record.UPDATED_BY = loginUser ?? record.UPDATED_BY;
        record.UPDATED_AT = now;

        const saved = await this.repo.save(record);

        await this.repo.createAuditLog({
            CONTRACT_ID: saved.CONTRACT_ID,
            FORM_REF_NO: this.formatFormRefNo(saved),
            MODULE_NAME: 'CONTRACT',
            ACTION_TYPE: 'SOFT_DELETE',
            OLD_VALUE: JSON.stringify(oldSnapshot),
            NEW_VALUE: JSON.stringify(this.buildSnapshot(saved)),
            REMARK: dto?.REMARK ?? null,
            ACTION_BY: loginUser ?? saved.UPDATED_BY,
            ACTION_AT: now,
        });

        return saved;
    }

    async getAttachments(contractId: number) {
        await this.findOne(contractId);
        return this.repo.findAttachmentsByContractId(contractId);
    }

    async uploadAttachment(
        contractId: number,
        file: Express.Multer.File,
        dto: UploadAttachmentDto,
        loginUser?: string,
    ) {
        if (!file) {
            throw new BadRequestException('File is required');
        }

        const record = await this.findOne(contractId);
        const destination = this.getAttachmentBaseDir(contractId);
        const now = new Date();

        try {
            const moved = await moveFileFromMulter({
                file,
                destination,
            });

            const attachment = await this.repo.createAttachment({
                CONTRACT_ID: contractId,
                DOC_CATEGORY: dto.DOC_CATEGORY,
                ORIG_FILE_NAME: moved.originalName,
                STORED_FILE_NAME: moved.newName,
                FILE_PATH: moved.path,
                FILE_SIZE: moved.size,
                MIME_TYPE: moved.mimetype,
                IS_ACTIVE: 'Y',
                UPLOADED_BY: loginUser,
                UPLOADED_AT: now,
            });

            if (record.HAS_ELEC_COPY !== 'Y') {
                record.HAS_ELEC_COPY = 'Y';
                record.UPDATED_BY = loginUser ?? record.UPDATED_BY;
                record.UPDATED_AT = now;
                await this.repo.save(record);
            }

            await this.repo.createAuditLog({
                CONTRACT_ID: contractId,
                FORM_REF_NO: this.formatFormRefNo(record),
                MODULE_NAME: 'ATTACHMENT',
                ACTION_TYPE: 'FILE_UPLOAD',
                OLD_VALUE: null,
                NEW_VALUE: JSON.stringify({
                    FILE_ID: attachment.FILE_ID,
                    DOC_CATEGORY: attachment.DOC_CATEGORY,
                    ORIG_FILE_NAME: attachment.ORIG_FILE_NAME,
                    FILE_SIZE: attachment.FILE_SIZE,
                }),
                REMARK: dto.REMARK ?? null,
                ACTION_BY: loginUser,
                ACTION_AT: now,
            });

            return attachment;
        } catch (err) {
            await cleanupTmp([file]);
            throw err;
        }
    }

    async getAttachmentFile(fileId: number) {
        const attachment = await this.repo.findAttachmentById(fileId);
        if (!attachment || attachment.IS_ACTIVE !== 'Y') {
            throw new NotFoundException(`Attachment #${fileId} not found`);
        }

        if (!attachment.FILE_PATH || !existsSync(attachment.FILE_PATH)) {
            throw new NotFoundException(`Attachment file for #${fileId} is missing on server`);
        }

        return attachment;
    }

    async removeAttachment(fileId: number, loginUser?: string, remark?: string) {
        const attachment = await this.repo.findAttachmentById(fileId);
        if (!attachment || attachment.IS_ACTIVE !== 'Y') {
            throw new NotFoundException(`Attachment #${fileId} not found`);
        }

        const now = new Date();
        attachment.IS_ACTIVE = 'N';
        await this.repo.saveAttachment(attachment);

        const remaining = await this.repo.countActiveAttachments(attachment.CONTRACT_ID);
        if (remaining === 0) {
            const record = await this.repo.findOneById(attachment.CONTRACT_ID);
            if (record && record.HAS_ELEC_COPY === 'Y') {
                record.HAS_ELEC_COPY = 'N';
                record.UPDATED_BY = loginUser ?? record.UPDATED_BY;
                record.UPDATED_AT = now;
                await this.repo.save(record);
            }
        }

        await this.repo.createAuditLog({
            CONTRACT_ID: attachment.CONTRACT_ID,
            MODULE_NAME: 'ATTACHMENT',
            ACTION_TYPE: 'FILE_DELETE',
            OLD_VALUE: JSON.stringify({
                FILE_ID: attachment.FILE_ID,
                DOC_CATEGORY: attachment.DOC_CATEGORY,
                ORIG_FILE_NAME: attachment.ORIG_FILE_NAME,
            }),
            NEW_VALUE: JSON.stringify({ FILE_ID: attachment.FILE_ID, IS_ACTIVE: 'N' }),
            REMARK: remark ?? null,
            ACTION_BY: loginUser,
            ACTION_AT: now,
        });

        return { deleted: true, FILE_ID: fileId };
    }

    async getAuditLogs(contractId: number) {
        await this.findOne(contractId);
        return this.repo.findAuditLogsByContractId(contractId);
    }

    async getDashboardSummary(query?: QueryRecordDto) {
        const rows = await this.repo.getDashboardStatusCounts(query);

        const summary = {
            total: 0,
            active: 0,
            expiringSoon: 0,
            expired: 0,
            terminated: 0,
            cancelled: 0,
            inactive: 0,
        };

        for (const row of rows) {
            const count = Number(row.CNT || 0);
            summary.total += count;

            if (row.RECORD_STATUS === 'CANCELLED') {
                summary.cancelled += count;
                continue;
            }
            if (row.RECORD_STATUS === 'INACTIVE') {
                summary.inactive += count;
                continue;
            }

            switch (row.SIGNED_STATUS) {
                case 'ACTIVE':
                    summary.active += count;
                    break;
                case 'EXPIRING_SOON':
                    summary.expiringSoon += count;
                    break;
                case 'EXPIRED':
                    summary.expired += count;
                    break;
                case 'TERMINATED':
                    summary.terminated += count;
                    break;
            }
        }

        return summary;
    }

    async getDashboardCharts(query?: QueryRecordDto) {
        const [summary, divisionRows] = await Promise.all([
            this.getDashboardSummary(query),
            this.repo.getDashboardDivisionCounts(query),
        ]);

        const total = summary.total;
        const pct = (count: number) =>
            total > 0 ? Math.round((count / total) * 10000) / 100 : 0;

        const byStatus = [
            { status: 'ACTIVE', count: summary.active, percentage: pct(summary.active) },
            {
                status: 'EXPIRING_SOON',
                count: summary.expiringSoon,
                percentage: pct(summary.expiringSoon),
            },
            { status: 'EXPIRED', count: summary.expired, percentage: pct(summary.expired) },
            {
                status: 'TERMINATED',
                count: summary.terminated,
                percentage: pct(summary.terminated),
            },
            {
                status: 'CANCELLED',
                count: summary.cancelled,
                percentage: pct(summary.cancelled),
            },
        ];

        const byDivision = divisionRows.map((row) => {
            const count = Number(row.CNT || 0);
            return {
                division: row.DIV_CODE,
                count,
                percentage: pct(count),
            };
        });

        return {
            total,
            byStatus,
            byDivision,
        };
    }

    async exportExcel(query?: QueryRecordDto) {
        const records = await this.repo.findAll(query);

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Contract Records');

        sheet.columns = [
            { header: 'Contract No.', key: 'CONTRACT_NO', width: 20 },
            { header: 'Contract Name', key: 'CONTRACT_NAME', width: 38 },
            { header: 'Contract Type', key: 'CONTRACT_TYPE', width: 26 },
            { header: 'Counterparty', key: 'PARTY_NAME', width: 30 },
            { header: 'Company Role', key: 'COMPANY_ROLE', width: 22 },
            { header: 'Signed Status', key: 'SIGNED_STATUS', width: 16 },
            { header: 'Record Status', key: 'RECORD_STATUS', width: 15 },
            { header: 'Confidentiality', key: 'CONFIDENTIALITY_LEVEL', width: 16 },
            { header: 'Signing Date', key: 'SIGNING_DATE', width: 14 },
            { header: 'Start Date', key: 'START_DATE', width: 14 },
            { header: 'End Date', key: 'END_DATE', width: 14 },
            { header: 'Contract Term', key: 'CONTRACT_TERM_TEXT', width: 20 },
            { header: 'Renewal Type', key: 'RENEWAL_TYPE', width: 16 },
            { header: 'Contract Value (THB)', key: 'CONTRACT_VALUE', width: 20 },
            { header: 'Owner EmpNo', key: 'OWNER_EMPNO', width: 14 },
            { header: 'Owner Name', key: 'OWNER_NAME', width: 26 },
            { header: 'Division', key: 'OWNER_DIV_CODE', width: 14 },
            { header: 'Organization', key: 'OWNER_ORG_NAME', width: 24 },
            { header: 'Storage Location', key: 'STORAGE_LOCATION', width: 28 },
            { header: 'Last Updated', key: 'UPDATED_AT', width: 18 },
        ];

        const headerRow = sheet.getRow(1);
        headerRow.font = { bold: true };
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

        for (const item of records) {
            sheet.addRow({
                CONTRACT_NO: item.CONTRACT_NO ?? '',
                CONTRACT_NAME: item.CONTRACT_NAME ?? '',
                CONTRACT_TYPE:
                    item.contractType?.TYPE_NAME_TH || item.contractType?.TYPE_NAME_EN || '',
                PARTY_NAME: item.party?.PARTY_NAME ?? '',
                COMPANY_ROLE:
                    item.companyRole?.ROLE_NAME_TH || item.companyRole?.ROLE_NAME_EN || '',
                SIGNED_STATUS: item.SIGNED_STATUS ?? '',
                RECORD_STATUS: item.RECORD_STATUS ?? '',
                CONFIDENTIALITY_LEVEL: item.CONFIDENTIALITY_LEVEL ?? '',
                SIGNING_DATE: item.SIGNING_DATE ?? '',
                START_DATE: item.START_DATE ?? '',
                END_DATE: item.IS_NO_END_DATE === 'Y' ? 'No End Date' : (item.END_DATE ?? ''),
                CONTRACT_TERM_TEXT: item.CONTRACT_TERM_TEXT ?? '',
                RENEWAL_TYPE: item.RENEWAL_TYPE ?? '',
                CONTRACT_VALUE: item.CONTRACT_VALUE ?? '',
                OWNER_EMPNO: item.OWNER_EMPNO ?? '',
                OWNER_NAME: item.OWNER_NAME ?? item.owner?.SNAME ?? '',
                OWNER_DIV_CODE: item.OWNER_DIV_CODE ?? '',
                OWNER_ORG_NAME: item.OWNER_ORG_NAME ?? '',
                STORAGE_LOCATION: item.STORAGE_LOCATION ?? '',
                UPDATED_AT: item.UPDATED_AT ?? '',
            });
        }

        const rawBuffer = await workbook.xlsx.writeBuffer();
        const buffer = Buffer.isBuffer(rawBuffer)
            ? rawBuffer
            : Buffer.from(rawBuffer as ArrayBuffer);
        const filename = `Contract_Record_${formatNow('YYYYMMDD_HHmm')}.xlsx`;

        return { buffer, filename };
    }

    async syncLifecycleStatuses(loginUser?: string) {
        const records = await this.repo.findActiveRecordsForStatusSync();
        const now = new Date();
        let updated = 0;

        for (const record of records) {
            const nextStatus = this.computeSignedStatus(
                record.END_DATE,
                record.IS_NO_END_DATE,
                record.SIGNED_STATUS,
            );
            if (nextStatus !== record.SIGNED_STATUS) {
                record.SIGNED_STATUS = nextStatus;
                record.UPDATED_BY = loginUser ?? 'SYSTEM_SYNC';
                record.UPDATED_AT = now;
                await this.repo.save(record);
                updated += 1;
            }
        }

        return {
            checked: records.length,
            updated,
        };
    }
}
