import { Injectable, NotFoundException } from '@nestjs/common';
import { StyFilesService } from 'src/gpreport/sty-files/sty-files.service';
import { CancelDto, ModifyDto } from '../dto/form.dto';
import { StyFormFilesRepository } from 'src/gpreport/sty-form-files/sty-form-files.repository';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { FormRepository } from '../repository/form.repository';
import { RevRepository } from '../repository/rev.repository';
import { DeleteFlowStepService } from 'src/webform/flow/delete-flow-step.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { FormService } from './form.service';
import { deleteFile } from 'src/common/utils/files.utils';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { SectionRepository } from '../repository/section.repository';
import { IdataRunRevision } from '../interface/approve.interface';
import { nextRevision } from 'src/common/utils/format.utils';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { OrganizationsService } from 'src/webform/organizations/organizations.service';

@Injectable()
export class ModifyService extends FormService {
    constructor(
        protected readonly fileService: StyFilesService,
        protected readonly linkRepo: StyFormFilesRepository,
        protected readonly createFormService: FormCreateService,
        protected readonly formmstService: FormmstService,
        protected readonly repo: FormRepository,
        protected readonly revRepo: RevRepository,
        protected readonly deleteFlowService: DeleteFlowStepService,
        protected readonly organizeService: OrganizationsService,
        protected readonly flowService: FlowService,
        private readonly sectionRepo: SectionRepository,
        private readonly doactionService: DoactionFlowService,
    ) {
        super(
            fileService,
            linkRepo,
            createFormService,
            formmstService,
            repo,
            revRepo,
            deleteFlowService,
            flowService,
            organizeService,
        );
    }

    private readonly deleteExtData = ['02', '03', '04', '05', '06', '07'];

    async modify(dto: ModifyDto, ip: string) {
        try {
            const form = await this.createForm(dto.USER_CREATE, ip);

            const owner = await this.revRepo.findOneByCode(dto.OWNERCODE);

            // บันทึกข้อมูลลงตาราง STY_CHEMICAL_FORM
            const createFormRecord = await this.repo.create({
                ...form,
                ...dto,
                OWNER: owner.OWNER,
                FORM_TYPE: 2,
            });

            await this.deleteFlowStep(form, this.deleteExtData);

            return {
                status: true,
                message: 'Form created successfully',
                data: createFormRecord,
            };
        } catch (error) {
            throw error;
        }
    }

    async cancel(dto: CancelDto, ip: string) {
        try {
            const form = await this.createForm(dto.USER_CREATE, ip);

            const owner = await this.revRepo.findOneByCode(dto.OWNERCODE);

            // บันทึกข้อมูลลงตาราง STY_CHEMICAL_FORM
            const createFormRecord = await this.repo.create({
                ...form,
                ...dto,
                OWNER: owner.OWNER,
                FORM_TYPE: 3,
            });

            // ลบ flow step ทั้งหมดที่เกี่ยวข้องกับฟอร์มนี้
            await this.deleteFlowStep(form, this.deleteExtData);

            return {
                status: true,
                message: 'Form cancelled successfully',
                data: createFormRecord,
            };
        } catch (error) {
            throw error;
        }
    }

    async approve(
        dto: doactionFlowDto,
        files: Express.Multer.File[],
        ip: string,
        type: 'modify' | 'cancel',
    ) {
        let movedTargets: string[] = [];
        try {
            const form: FormDto = {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            };
            const today = new Date();
            const data = await this.repo.findOneByForm(form);
            if (!data) {
                throw new NotFoundException('Form not found');
            }
            const dataMaster = await this.revRepo.findOneByCode('999999');
            const dataOwner = await this.revRepo.findOneByCode(data.OWNERCODE);
            const dataUpdateRevision: IdataRunRevision[] = [
                dataMaster,
                dataOwner,
            ].map((owner) => {
                const revision = nextRevision(owner.REV);
                return {
                    ...owner,
                    USER_APPROVE: dto.EMPNO,
                    APPROVE_DATE: today,
                    USER_UPDATE: dto.EMPNO,
                    UPDATE_DATE: today,
                    REV: revision,
                };
            });
            // อัปเดต STY_CHEMICAL_FORM (Chemical form data)
            const saveForm = await this.repo.create({
                ...form,
                AMEC_SDS_ID: data.AMEC_SDS_ID || null,
                REVISION: nextRevision(data.MASTER.REV),
            });
            // console.log(saveForm);

            // อัปเดต STY_CHEMICAL_REV (Chemical section master)
            const saveRevision = await this.revRepo.create(dataUpdateRevision);
            // console.log(saveRevision);

            let dataUpdateSection = type === 'modify' ? {
                USED_FOR: data.USED_FOR,
                USED_AREA: data.USED_AREA,
                KEEPING_POINT: data.KEEPING_POINT,
                USER_UPDATE: dto.EMPNO,
                UPDATE_DATE: today,
            } : {
                STATUS: 0,
                USER_UPDATE: dto.EMPNO,
                UPDATE_DATE: today,
            };

            // STY_CHEMICAL_SECTION (Chemical section data)
            const saveSection = await this.sectionRepo.update(
                {
                    OWNERCODE: data.OWNERCODE,
                    AMEC_SDS_ID: data.AMEC_SDS_ID,
                },
                dataUpdateSection,
            );
            // action flow
            await this.doactionService.doAction(
                {
                    ...form,
                    EMPNO: dto.EMPNO,
                    ACTION: dto.ACTION,
                    REMARK: dto.REMARK,
                },
                ip,
            );
            return {
                status: true,
                message: 'Approval process completed successfully',
            };
        } catch (error) {
            await Promise.allSettled([
                ...movedTargets.map((p) => deleteFile(p)), // - ลบไฟล์ที่ "ปลายทาง" ทั้งหมดที่ย้ายสำเร็จไปแล้ว (กัน orphan file)
                ...files.map((f) => deleteFile(f.path)), // - ลบไฟล์ใน tmp ที่ยังไม่ได้ย้าย (กันค้าง)
            ]);
            throw error;
        }
    }
}
