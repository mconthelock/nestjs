import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_DETAIL } from 'src/common/Entities/webform/table/GPUNF_DETAIL.entity';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { DeleteFlowStepService } from 'src/webform/flow/delete-flow-step.service';
import { UsersService } from 'src/amec/users/users.service';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { UniformTransactionRepository } from 'src/gpreport/uniform/transaction.repository';
import { SearchGpUnfDto } from './dto/search-gp-unf.dto';
import { CreateGpUnfDto } from './dto/create-gp-unf.dto';
import { ReviseGpUnfQtyDto } from './dto/revise-gp-unf-qty.dto';
import { IssueNewEmployeeDto } from './dto/issue-new-employee.dto';
import { GpUnfRepository } from './gp-unf.repository';

@Injectable()
export class GpUnfService {
    constructor(
        private readonly repo: GpUnfRepository,
        @InjectRepository(GPUNF_FORM, 'mitsuConnection')
        private readonly form: Repository<GPUNF_FORM>,
        private readonly formmstService: FormmstService,
        private readonly formCreateService: FormCreateService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly deleteFlowStepService: DeleteFlowStepService,
        private readonly usersService: UsersService,
        private readonly uniformTransactionRepo: UniformTransactionRepository,
    ) {}

    getTypes() {
        return this.repo.findTypes();
    }

    async search(q: SearchGpUnfDto) {
        const qb = this.form
            .createQueryBuilder('unfform')
            .leftJoinAndSelect('unfform.details', 'unfdetails')
            .leftJoinAndSelect('unfdetails.uniform', 'uniform')
            .leftJoinAndSelect('uniform.category', 'category')
            .leftJoinAndSelect('unfdetails.olduniform', 'olduniform')
            .leftJoinAndSelect('olduniform.category', 'oldcategory')
            .leftJoinAndSelect('unfform.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('form.flow', 'flow')
            .leftJoinAndSelect('flow.steps', 'steps')
            .leftJoinAndSelect('unfform.requestType', 'requestType')
            .orderBy('unfdetails.URD_ID', 'ASC');
        await applyDynamicFilters(qb, q, 'unfform');
        return qb.getMany();
    }

    async create(dto: CreateGpUnfDto, ip: string) {
        if (!Array.isArray(dto.DETAILS) || dto.DETAILS.length === 0) {
            throw new BadRequestException('กรุณาเลือกรายการยูนิฟอร์มอย่างน้อย 1 รายการ');
        }

        const requester = await this.usersService.findEmp(dto.REQBY);
        if (this.isMaleEmployee(requester)) {
            if (String(dto.REQUEST_TYPE).trim() === '2') {
                throw new BadRequestException('พนักงานผู้ชายไม่สามารถขอเบิกประเภทนี้ได้');
            }
            const maleExcludedCatIds = new Set([5, 6, 7, 8]);
            const hasExcludedItem = dto.DETAILS.some((item) =>
                maleExcludedCatIds.has(Number(item.UNIFORM_CATEGORY)),
            );
            if (hasExcludedItem) {
                throw new BadRequestException('พนักงานผู้ชายไม่สามารถเบิกรายการชุดพนักงานกลุ่มนี้ได้');
            }
        }

        let nfrmno = dto.NFRMNO;
        let vorgno = dto.VORGNO;
        let cyear = dto.CYEAR;

        if (!nfrmno || !vorgno || !cyear) {
            const formmst = await this.formmstService.getFormMasterByVaname('GP-UNF');
            if (!formmst) {
                throw new BadRequestException('Form master not found for GP-UNF');
            }
            nfrmno = formmst.NNO;
            vorgno = formmst.VORGNO;
            cyear = formmst.CYEAR;
        }

        const createForm = await this.formCreateService.create(
            {
                NFRMNO: nfrmno,
                VORGNO: vorgno,
                CYEAR: cyear,
                REQBY: dto.REQBY,
                INPUTBY: dto.INPUTBY,
                REMARK: dto.REMARK ?? '',
            },
            ip,
        );

        if (!createForm?.status || !createForm?.data) {
            const errMsg =
                createForm?.message?.message || createForm?.message || 'Form creation failed';
            throw new BadRequestException(`Form creation failed: ${errMsg}`);
        }

        const formKey = {
            NFRMNO: Number(createForm.data.NFRMNO),
            VORGNO: String(createForm.data.VORGNO),
            CYEAR: String(createForm.data.CYEAR),
            CYEAR2: String(createForm.data.CYEAR2),
            NRUNNO: Number(createForm.data.NRUNNO),
        };

        await this.pruneFlowByRequestType(formKey, String(dto.REQUEST_TYPE).trim());

        await this.repo.createForm({
            ...formKey,
            REQUEST_TYPE: String(dto.REQUEST_TYPE),
            JOB: dto.JOB ?? null,
            ATTACH_FILE: dto.ATTACH_FILE ?? null,
            EMP_INPUT: dto.INPUTBY,
            EMP_REQUEST: dto.REQBY,
            CREATE_DATE: new Date(),
            ADDRESS: dto.ADDRESS ?? null,
            AGREE_SARARY: dto.AGREE_SARARY ?? null,
            CONFIRMED: dto.CONFIRMED ?? null,
        });

        const reqTypeNum = Number(dto.REQUEST_TYPE) || 0;
        const details: Partial<GPUNF_DETAIL>[] = dto.DETAILS.map((item, idx) => ({
            ...formKey,
            URD_ID: idx + 1,
            UNIFORM_CATEGORY: Number(item.UNIFORM_CATEGORY),
            UNIFORM_TYPE: Number(item.UNIFORM_TYPE),
            UNIFORM_OLD_TYPE:
                item.UNIFORM_OLD_TYPE !== undefined && item.UNIFORM_OLD_TYPE !== null
                    ? Number(item.UNIFORM_OLD_TYPE)
                    : null,
            QTY: Number(item.QTY),
            REQUEST_TYPE:
                item.REQUEST_TYPE !== undefined && item.REQUEST_TYPE !== null
                    ? Number(item.REQUEST_TYPE)
                    : reqTypeNum,
        }));

        await this.repo.createDetails(details);

        return {
            status: true,
            message: 'GP-UNF form created successfully',
            data: formKey,
        };
    }

    private async pruneFlowByRequestType(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        requestType: string,
    ) {
        let extDataToRemove: string[] = [];
        if (requestType === '2') {
            extDataToRemove = ['02', '03', '04'];
        } else if (requestType === '3' || requestType === '4' || requestType === '6') {
            extDataToRemove = ['01', '02', '03', '04'];
        }

        if (extDataToRemove.length === 0) return;

        const allSteps = await this.deleteFlowStepService.getFlow(formKey);
        const targetSteps = allSteps.filter((step) =>
            extDataToRemove.includes(String(step.CEXTDATA ?? '').trim()),
        );

        if (targetSteps.length === 0) return;

        for (const step of targetSteps) {
            await this.deleteFlowStepService.deleteFlowStep({
                ...formKey,
                CSTEPNO: step.CSTEPNO,
            });
        }

        await this.deleteFlowStepService.resetFlow(formKey);
    }

    private isMaleEmployee(emp: any): boolean {
        if (!emp) return false;
        const sex = String(emp.EMPSEX ?? '').trim().toUpperCase();
        if (sex) {
            if (['M', 'MALE', '1', 'ชาย'].includes(sex)) return true;
            if (['F', 'FEMALE', '2', 'หญิง'].includes(sex)) return false;
        }
        const preEn = String(emp.SEMPPRE ?? '').trim().toUpperCase();
        const preTh = String(emp.SEMPPRT ?? '').trim();
        return preEn === 'MR.' || preEn === 'MR' || preTh === 'นาย';
    }

    async approve(dto: doactionFlowDto, ip: string) {
        if (String(dto.ACTION ?? '').trim().toLowerCase() === 'approve') {
            const activeSteps = await this.deleteFlowStepService.getFlow({
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
                CSTEPST: '3',
            });
            const isStep19 = activeSteps.some(
                (step) => String(step.CSTEPNO ?? '').trim() === '19',
            );
            if (isStep19) {
                throw new BadRequestException('ขั้นตอน CSTEPNO = 19 ไม่อนุญาตให้ Approve แบบฟอร์มนี้ได้');
            }
        }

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

    async reviseQty(dto: ReviseGpUnfQtyDto) {
        const formKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const activeSteps = await this.deleteFlowStepService.getFlow({
            ...formKey,
            CSTEPST: '3',
        });
        const isAdminStep = activeSteps.some(
            (step) => String(step.CSTEPNO ?? '').trim() === '19',
        );
        if (!isAdminStep) {
            throw new BadRequestException(
                'สามารถปรับแก้จำนวนได้เฉพาะในขั้นตอนการอนุมัติของ Admin เท่านั้น',
            );
        }

        const existingDetails = await this.repo.findDetails(formKey);
        if (existingDetails.length === 0) {
            throw new BadRequestException('ไม่พบรายการยูนิฟอร์มในแบบฟอร์มนี้');
        }

        const existingMap = new Map<number, GPUNF_DETAIL>(
            existingDetails.map((item) => [Number(item.URD_ID), item]),
        );
        const revisedMap = new Map<number, number>();

        for (const item of dto.DETAILS) {
            const urdId = Number(item.URD_ID);
            const qty = Number(item.QTY);
            const existing = existingMap.get(urdId);

            if (!existing) {
                throw new BadRequestException(`ไม่พบรายการยูนิฟอร์มลำดับที่ ${urdId}`);
            }
            if (!Number.isInteger(qty) || qty < 0) {
                throw new BadRequestException(
                    `จำนวนรายการลำดับที่ ${urdId} ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป`,
                );
            }
            const originalQty = Number(existing.QTY ?? 0);
            if (qty > originalQty) {
                throw new BadRequestException(
                    `จำนวนที่ปรับแก้ของรายการลำดับที่ ${urdId} (${qty}) ต้องไม่เกินจำนวนที่ขอ (${originalQty})`,
                );
            }
            revisedMap.set(urdId, qty);
        }

        const totalRevisedQty = existingDetails.reduce((sum, detail) => {
            const urdId = Number(detail.URD_ID);
            const nextQty = revisedMap.has(urdId)
                ? revisedMap.get(urdId)!
                : Number(detail.QTY ?? 0);
            return sum + nextQty;
        }, 0);

        if (totalRevisedQty <= 0) {
            throw new BadRequestException(
                'จำนวนจ่ายรวมต้องมากกว่า 0 หากไม่สามารถจ่ายสินค้าได้ กรุณาปฏิเสธคำขอแทน',
            );
        }

        const updated: { URD_ID: number; OLD_QTY: number; QTY: number }[] = [];
        for (const [urdId, newQty] of revisedMap.entries()) {
            const existing = existingMap.get(urdId)!;
            const oldQty = Number(existing.QTY ?? 0);
            if (oldQty !== newQty) {
                await this.repo.updateDetailQty(formKey, urdId, newQty);
                updated.push({ URD_ID: urdId, OLD_QTY: oldQty, QTY: newQty });
            }
        }

        return {
            status: true,
            message: 'ปรับแก้จำนวนรายการยูนิฟอร์มเรียบร้อยแล้ว',
            data: updated,
        };
    }

    async issueNewEmployee(dto: IssueNewEmployeeDto, ip: string) {
        if (!Array.isArray(dto.DETAILS) || dto.DETAILS.length === 0) {
            throw new BadRequestException('กรุณาเลือกรายการยูนิฟอร์มอย่างน้อย 1 รายการ');
        }

        const reqBy = String(dto.REQBY ?? '').trim();
        const inputBy = String(dto.INPUTBY ?? '').trim();
        const remark = String(dto.REMARK ?? '').trim();

        if (!reqBy) {
            throw new BadRequestException('กรุณาระบุรหัสพนักงานใหม่');
        }
        if (!inputBy) {
            throw new BadRequestException('กรุณาระบุรหัสผู้ทำรายการ');
        }

        const uniqueProdIds = [...new Set(dto.DETAILS.map((item) => Number(item.PROD_ID)))];
        const products = await this.repo.findProductsByIds(uniqueProdIds);
        const productMap = new Map(products.map((p) => [Number(p.PROD_ID), p]));

        for (const item of dto.DETAILS) {
            const prodId = Number(item.PROD_ID);
            const qty = Number(item.QTY);
            if (!productMap.has(prodId)) {
                throw new BadRequestException(`ไม่พบข้อมูลสินค้า PROD_ID: ${prodId}`);
            }
            if (!Number.isInteger(qty) || qty <= 0) {
                throw new BadRequestException(`จำนวนสินค้าต้องมากกว่า 0 (PROD_ID: ${prodId})`);
            }
        }

        const formmst = await this.formmstService.getFormMasterByVaname('GP-UNF');
        if (!formmst) {
            throw new BadRequestException('Form master not found for GP-UNF');
        }

        const createForm = await this.formCreateService.create(
            {
                NFRMNO: formmst.NNO,
                VORGNO: formmst.VORGNO,
                CYEAR: formmst.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: remark || 'จ่ายชุดพนักงานใหม่',
            },
            ip,
        );

        if (!createForm?.status || !createForm?.data) {
            const errMsg =
                createForm?.message?.message || createForm?.message || 'Form creation failed';
            throw new BadRequestException(`Form creation failed: ${errMsg}`);
        }

        const formKey = {
            NFRMNO: Number(createForm.data.NFRMNO),
            VORGNO: String(createForm.data.VORGNO),
            CYEAR: String(createForm.data.CYEAR),
            CYEAR2: String(createForm.data.CYEAR2),
            NRUNNO: Number(createForm.data.NRUNNO),
        };

        await this.pruneFlowByRequestType(formKey, '6');
        await this.repo.autoApproveForm(
            formKey,
            inputBy,
            ip,
            remark || 'Auto Approve (จ่ายชุดพนักงานใหม่)',
        );

        await this.repo.createForm({
            ...formKey,
            REQUEST_TYPE: '6',
            JOB: null,
            ATTACH_FILE: null,
            EMP_INPUT: inputBy,
            EMP_REQUEST: reqBy,
            CREATE_DATE: new Date(),
            ADDRESS: null,
            AGREE_SARARY: null,
            CONFIRMED: '1',
        });

        const details: Partial<GPUNF_DETAIL>[] = dto.DETAILS.map((item, idx) => {
            const prod = productMap.get(Number(item.PROD_ID))!;
            return {
                ...formKey,
                URD_ID: idx + 1,
                UNIFORM_CATEGORY: Number(prod.PROD_CATEGORY),
                UNIFORM_TYPE: Number(item.PROD_ID),
                UNIFORM_OLD_TYPE: null,
                QTY: Number(item.QTY),
                REQUEST_TYPE: 6,
            };
        });

        await this.repo.createDetails(details);

        const vaname = String(formmst.VANAME || 'GP-UNF').trim();
        const yearShort = String(formKey.CYEAR2).slice(-2);
        const runNo = String(formKey.NRUNNO).padStart(6, '0');
        const formNo = `${vaname}${yearShort}-${runNo}`;

        const reqTypeRow = await this.repo.findTypeById(6);
        const typeLabel = String(reqTypeRow?.RT_DETAIL ?? '').trim() || 'New Employee';
        const txTypeDetail = remark ? `${typeLabel} (${remark})` : typeLabel;

        const txRes = await this.uniformTransactionRepo.recordApprovalTransactions({
            REQUEST_TYPE: 6,
            EMPNO: inputBy,
            FORMNO: formNo,
            TYPE_DETAIL: txTypeDetail,
            DETAILS: dto.DETAILS.map((item) => ({
                PROD_ID: Number(item.PROD_ID),
                QTY: Number(item.QTY),
            })),
        });

        return {
            status: true,
            message: 'บันทึกการจ่ายชุดพนักงานใหม่เรียบร้อยแล้ว',
            data: {
                ...formKey,
                FORMNO: formNo,
                TRANSACTIONS: txRes.data,
            },
        };
    }

    async getUniformView(options?: any) {
        return this.repo.getUniformView(options);
    }

    async getCategory() {
        return this.repo.getCategory();
    }

    async getSize(options?: any) {
        return this.repo.getSize(options);
    }
}
