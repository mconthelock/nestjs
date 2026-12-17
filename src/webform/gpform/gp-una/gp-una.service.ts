import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { promises as fs } from 'fs';
import { join } from 'path';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { GpFileService } from 'src/webform/gpform/gp-file/gp-file.service';
import { deleteFile } from 'src/common/utils/files.utils';
import { GpUnaRepository } from './gp-una.repository';
import { calculateGpUnaReport, resolveReportPeriod } from './gp-una.calculator';
import { buildGpUnaExcelBuffer } from './gp-una.excel';
import { CronCreateGpUnaDto } from './dto/cron-create-gp-una.dto';
import { SearchGpUnaDto } from './dto/search-gp-una.dto';
import { RefreshGpUnaDto } from './dto/refresh-gp-una.dto';
import { SubmitGpUnaDto } from './dto/submit-gp-una.dto';
import { GpUnaFormKey, GpUnaReportData } from './gp-una.types';

@Injectable()
export class GpUnaService {
    constructor(
        private readonly repo: GpUnaRepository,
        private readonly formmstService: FormmstService,
        private readonly formCreateService: FormCreateService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly gpFileService: GpFileService,
    ) {}

    private formatFormNo(vaname: string, cyear2: string, nrunno: number): string {
        const yearShort = String(cyear2).slice(-2);
        const runNo = String(nrunno).padStart(6, '0');
        return `${vaname}${yearShort}-${runNo}`;
    }

    private buildAttachmentDir(vaname: string, formNo: string): string {
        const basePath = process.env.AMEC_FILE_PATH || './files';
        const state = process.env.STATE || 'local';
        return join(basePath, state, 'Form', 'GP', vaname, formNo);
    }

    private async generateAndAttachExcel(params: {
        formKey: GpUnaFormKey;
        vaname: string;
        formNo: string;
        periodYear: number;
        periodMonth: number;
        excelBuffer: Buffer;
        createBy: string;
        replaceExisting?: boolean;
    }) {
        const {
            formKey,
            vaname,
            formNo,
            periodYear,
            periodMonth,
            excelBuffer,
            createBy,
            replaceExisting = false,
        } = params;

        if (replaceExisting) {
            const existingFiles = await this.gpFileService.getFile(formKey);
            for (const f of existingFiles) {
                await this.gpFileService.deleteFileByID(f.FILE_ID);
                if (f.FILE_PATH && f.FILE_FNAME) {
                    await deleteFile(join(f.FILE_PATH, f.FILE_FNAME));
                }
            }
        }

        const dir = this.buildAttachmentDir(vaname, formNo);
        await fs.mkdir(dir, { recursive: true });

        const mm = String(periodMonth).padStart(2, '0');
        const originalName = `Stock_Uniform_${periodYear}-${mm}.xlsx`;
        const storedName = `${Date.now()}_${originalName}`;
        const fullPath = join(dir, storedName);

        await fs.writeFile(fullPath, excelBuffer);

        const inserted = await this.gpFileService.create({
            ...formKey,
            FILE_ONAME: originalName,
            FILE_FNAME: storedName,
            FILE_USERCREATE: createBy,
            FILE_PATH: dir,
        });

        return inserted.data;
    }

    private async computeMonthlyData(year?: number, month?: number) {
        const period = resolveReportPeriod(year, month);
        const [products, transactions, gpUnfForms] = await Promise.all([
            this.repo.findAllUniformsWithCategory(),
            this.repo.findAllTransactions(),
            this.repo.findAllGpUnfForms(),
        ]);

        const calc = calculateGpUnaReport({
            period,
            products,
            transactions,
            gpUnfForms,
        });

        const excelBuffer = await buildGpUnaExcelBuffer(calc.report.period, calc.sheets);
        return { period, calc, excelBuffer };
    }

    private parseReportData(raw: string | null | undefined): GpUnaReportData | null {
        if (!raw) return null;
        try {
            return JSON.parse(raw) as GpUnaReportData;
        } catch {
            return null;
        }
    }

    async cronCreate(dto: CronCreateGpUnaDto, ip: string) {
        const reqBy = String(dto.REQBY ?? '').trim();
        const inputBy = String(dto.INPUTBY ?? reqBy).trim();
        if (!reqBy) {
            throw new BadRequestException('REQBY is required');
        }

        const period = resolveReportPeriod(dto.YEAR, dto.MONTH);

        if (!dto.FORCE) {
            const existing = await this.repo.findActiveByPeriod(period.year, period.month);
            if (existing) {
                return {
                    status: true,
                    alreadyExists: true,
                    message: `GP-UNA form for ${period.year}-${String(period.month).padStart(2, '0')} already exists`,
                    data: {
                        NFRMNO: existing.NFRMNO,
                        VORGNO: existing.VORGNO,
                        CYEAR: existing.CYEAR,
                        CYEAR2: existing.CYEAR2,
                        NRUNNO: existing.NRUNNO,
                        REPORT_YEAR: existing.REPORT_YEAR,
                        REPORT_MONTH: existing.REPORT_MONTH,
                    },
                };
            }
        }

        const formmst = await this.formmstService.getFormMasterByVaname('GP-UNA');
        if (!formmst) {
            throw new NotFoundException('Form master not found for GP-UNA');
        }

        const { calc, excelBuffer } = await this.computeMonthlyData(period.year, period.month);

        const defaultRemark =
            String(dto.REMARK ?? '').trim() ||
            `รายงานความเคลื่อนไหว Stock Uniform ประจำเดือน ${String(period.month).padStart(2, '0')}/${period.year}`;

        const createForm = await this.formCreateService.create(
            {
                NFRMNO: formmst.NNO,
                VORGNO: formmst.VORGNO,
                CYEAR: formmst.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: defaultRemark,
                DRAFT: '0',
            },
            ip,
        );

        if (!createForm?.status || !createForm?.data) {
            const errMsg =
                createForm?.message?.message || createForm?.message || 'Form creation failed';
            throw new BadRequestException(`Form creation failed: ${errMsg}`);
        }

        const formKey: GpUnaFormKey = {
            NFRMNO: Number(createForm.data.NFRMNO),
            VORGNO: String(createForm.data.VORGNO),
            CYEAR: String(createForm.data.CYEAR),
            CYEAR2: String(createForm.data.CYEAR2),
            NRUNNO: Number(createForm.data.NRUNNO),
        };

        const nowDate = new Date();
        await this.repo.insertForm({
            ...formKey,
            REPORT_YEAR: period.year,
            REPORT_MONTH: period.month,
            PERIOD_START: period.startDate,
            PERIOD_END: period.endDate,
            REPORT_DATA: JSON.stringify(calc.report),
            CREATE_DATE: nowDate,
            CREATE_BY: inputBy,
            UPDATE_DATE: nowDate,
            UPDATE_BY: inputBy,
        });

        const vaname = String(formmst.VANAME || 'GP-UNA').trim();
        const formNo = this.formatFormNo(vaname, formKey.CYEAR2, formKey.NRUNNO);

        const file = await this.generateAndAttachExcel({
            formKey,
            vaname,
            formNo,
            periodYear: period.year,
            periodMonth: period.month,
            excelBuffer,
            createBy: inputBy,
            replaceExisting: false,
        });

        return {
            status: true,
            alreadyExists: false,
            message: 'GP-UNA draft form created successfully',
            data: {
                ...formKey,
                FORMNO: formNo,
                REPORT_YEAR: period.year,
                REPORT_MONTH: period.month,
                report: calc.report,
                file,
            },
        };
    }

    async search(dto: SearchGpUnaDto) {
        const records = await this.repo.search(dto);
        const enriched = await Promise.all(
            records.map(async (rec) => {
                const formKey: GpUnaFormKey = {
                    NFRMNO: Number(rec.NFRMNO),
                    VORGNO: String(rec.VORGNO),
                    CYEAR: String(rec.CYEAR),
                    CYEAR2: String(rec.CYEAR2),
                    NRUNNO: Number(rec.NRUNNO),
                };
                const files = await this.gpFileService.getFile(formKey);
                return {
                    ...rec,
                    report: this.parseReportData(rec.REPORT_DATA),
                    files,
                };
            }),
        );
        return enriched;
    }

    async refreshData(dto: RefreshGpUnaDto) {
        const formKey: GpUnaFormKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const empno = String(dto.EMPNO ?? '').trim();

        const record = await this.repo.findByKey(formKey);
        if (!record) {
            throw new NotFoundException('ไม่พบข้อมูลแบบฟอร์ม GP-UNA');
        }

        if (String(record.form?.CST ?? '').trim() !== '0') {
            throw new BadRequestException('สามารถ Update Data ได้เฉพาะแบบฟอร์มที่อยู่ในสถานะ Draft เท่านั้น');
        }

        const requester = String(record.form?.VREQNO ?? '').trim();
        if (!empno || empno !== requester) {
            throw new ForbiddenException('อนุญาตให้เฉพาะ Requester กด Update Data เท่านั้น');
        }

        const { calc, excelBuffer } = await this.computeMonthlyData(
            record.REPORT_YEAR,
            record.REPORT_MONTH,
        );

        const nowDate = new Date();
        await this.repo.updateForm(formKey, {
            REPORT_DATA: JSON.stringify(calc.report),
            UPDATE_DATE: nowDate,
            UPDATE_BY: empno,
        });

        const vaname = String(record.form?.formmst?.VANAME || 'GP-UNA').trim();
        const formNo = this.formatFormNo(vaname, formKey.CYEAR2, formKey.NRUNNO);

        await this.generateAndAttachExcel({
            formKey,
            vaname,
            formNo,
            periodYear: record.REPORT_YEAR,
            periodMonth: record.REPORT_MONTH,
            excelBuffer,
            createBy: empno,
            replaceExisting: true,
        });

        const files = await this.gpFileService.getFile(formKey);

        return {
            status: true,
            message: 'อัปเดตข้อมูลรายงานและไฟล์แนบเรียบร้อยแล้ว',
            data: {
                ...formKey,
                UPDATE_DATE: nowDate,
                UPDATE_BY: empno,
                report: calc.report,
                files,
            },
        };
    }

    async submitDraft(dto: SubmitGpUnaDto, ip: string) {
        const formKey: GpUnaFormKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const empno = String(dto.EMPNO ?? '').trim();

        const record = await this.repo.findByKey(formKey);
        if (!record) {
            throw new NotFoundException('ไม่พบข้อมูลแบบฟอร์ม GP-UNA');
        }

        if (String(record.form?.CST ?? '').trim() !== '0') {
            throw new BadRequestException('แบบฟอร์มนี้ไม่ได้อยู่ในสถานะ Draft');
        }

        const requester = String(record.form?.VREQNO ?? '').trim();
        if (!empno || empno !== requester) {
            throw new ForbiddenException('อนุญาตให้เฉพาะ Requester ส่งอนุมัติแบบฟอร์มนี้เท่านั้น');
        }

        const remark = String(dto.REMARK ?? record.form?.VREMARK ?? '').trim();
        if (dto.REMARK !== undefined) {
            await this.repo.updateFormRemark(formKey, remark);
        }

        const doAction = await this.doactionFlowService.doAction(
            {
                ...formKey,
                ACTION: 'approve',
                EMPNO: empno,
                REMARK: remark,
            },
            ip,
        );

        if (!doAction.status) {
            throw new BadRequestException(doAction.message || 'ส่งอนุมัติไม่สำเร็จ');
        }

        return {
            status: true,
            message: 'ส่งอนุมัติแบบฟอร์ม GP-UNA เรียบร้อยแล้ว',
            data: doAction,
        };
    }

    async approve(dto: doactionFlowDto, ip: string) {
        const doAction = await this.doactionFlowService.doAction(
            {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
                ACTION: dto.ACTION,
                EMPNO: dto.EMPNO,
                REMARK: dto.REMARK,
                ...(dto.CEXTDATA !== undefined && { CEXTDATA: dto.CEXTDATA }),
            },
            ip,
        );
        if (!doAction.status) {
            throw new BadRequestException(doAction.message || 'Approval action failed');
        }
        return doAction;
    }
}
