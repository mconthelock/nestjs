import { Injectable, NotFoundException } from '@nestjs/common';

import { ApproveDto } from '../dto/form.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';
import { STY_CHEMICAL } from 'src/common/Entities/gpreport/table/STY_CHEMICAL.entity';

import { RevRepository } from '../repository/rev.repository';
import { FileRepository } from '../repository/file.repository';
import { FormRepository } from '../repository/form.repository';
import { MasterRepository } from '../repository/master.repository';
import { StyFormFilesRepository } from 'src/gpreport/sty-form-files/sty-form-files.repository';
import { SectionRepository } from '../repository/section.repository';

import { FormService } from './form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { StyFilesService } from 'src/gpreport/sty-files/sty-files.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { SequenceOrgService } from 'src/webform/sequence-org/sequence-org.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { DeleteFlowStepService } from 'src/webform/flow/delete-flow-step.service';

import { deleteFile } from 'src/common/utils/files.utils';
import { nextRevision } from 'src/common/utils/format.utils';
import {
    IdataUpdateForm,
    IdataRunRevision,
} from '../interface/approve.interface';
import { StyTypeService } from 'src/gpreport/sty-type/sty-type.service';
import { SectionDetailRepository } from '../repository/section-detail.repository';
import { OrganizationsService } from 'src/webform/organizations/organizations.service';

@Injectable()
export class ApproveService extends FormService {
    constructor(
        protected readonly fileService: StyFilesService,
        protected readonly linkRepo: StyFormFilesRepository,
        protected readonly createFormService: FormCreateService,
        protected readonly formmstService: FormmstService,
        protected readonly repo: FormRepository,
        protected readonly revRepo: RevRepository,
        protected readonly deleteFlowService: DeleteFlowStepService,
        protected readonly flowService: FlowService,
        protected readonly organizeService: OrganizationsService,
        private readonly seqOrgService: SequenceOrgService,
        private readonly doactionService: DoactionFlowService,
        private readonly masterRepo: MasterRepository,
        private readonly linkChemicalRepo: FileRepository,
        private readonly typeService: StyTypeService,
        private readonly sectionRepo: SectionRepository,
        private readonly detailRepo: SectionDetailRepository,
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

    async approve(dto: ApproveDto, files: Express.Multer.File[], ip: string) {
        let movedTargets: string[] = [];
        try {
            const {
                NFRMNO,
                VORGNO,
                CYEAR,
                CYEAR2,
                NRUNNO,
                CEXTDATA_APV,
                ...data
            } = dto;
            const form: FormDto = {
                NFRMNO,
                VORGNO,
                CYEAR,
                CYEAR2,
                NRUNNO,
            };
            switch (CEXTDATA_APV) {
                case '00':
                    await this.safetySetFlow(form, dto);
                    break;
                case '02':
                    await this.repo.create({
                        ...form,
                        EFC_REASON: dto.EFC_REASON || null,
                        EFC_RESULT: dto.EFC_RESULT,
                        EFC_WASTE: dto.EFC_WASTE,
                    });
                    break;
                case '04':
                    await this.repo.create({
                        ...form,
                        PUR_CODE: dto.PUR_CODE,
                        PUR_INCHARGE: dto.PUR_INCHARGE,
                        PRODUCT_CODE: dto.PRODUCT_CODE || null,
                        VENDOR: dto.VENDOR,
                        VENDOR_NAME: dto.VENDOR_NAME,
                        VENDOR_TAX_NO: dto.VENDOR_TAX_NO,
                        VENDOR_ADDRESS: dto.VENDOR_ADDRESS,
                        PACKING_UNIT: dto.PACKING_UNIT,
                        PACKING_MATERIAL: dto.PACKING_MATERIAL,
                        PACKING_TYPE: dto.PACKING_TYPE,
                        PACKING_TYPE_OTHER: dto.PACKING_TYPE_OTHER || null,
                    });
                    break;
                case '06':
                    await this.repo.create({
                        ...form,
                        LAW: dto.LAW,
                        HEALTH: dto.HEALTH,
                        BEI: dto.BEI || null,
                        ENVIRONMENT: dto.ENVIRONMENT,
                        EVM_PARAMETER: dto.EVM_PARAMETER || null,
                        PPE: dto.PPE,
                        PPE_EQUIPMENT: dto.PPE_EQUIPMENT || null,
                        SPECIAL_CONTROLLER: dto.SPECIAL_CONTROLLER,
                        FIRE_EQUIPMENT: dto.FIRE_EQUIPMENT,
                        CLASS: dto.CLASS,
                        HAZARDOUS: dto.HAZARDOUS,
                        CARCINOGENS: dto.CARCINOGENS,
                        CAS_NO: dto.CAS_NO || null,
                        SUBSTANCE_NAME: dto.SUBSTANCE_NAME || null,
                        SUBSTANCE_WEIGHT: dto.SUBSTANCE_WEIGHT || null,
                        SUBSTANCE_TYPE: dto.SUBSTANCE_TYPE || null,
                        CARCINOGENS_DETAIL: dto.CARCINOGENS_DETAIL || null,
                        CARCINOGENS_TYPE: dto.CARCINOGENS_TYPE || null,
                    });
                    break;
                case '07':
                    await this.lastApprove(form, dto);
                    break;
                default:
                    break;
            }
            // ลบไฟล์ที่ถูกระบุใน DELETE_FILES
            if (dto.DELETE_FILES && dto.DELETE_FILES.length > 0) {
                await this.fileService.disable(dto.DELETE_FILES, dto.EMPNO);
                await this.linkRepo.deleteByFileId(dto.DELETE_FILES);
            }

            // บันทึกไฟล์
            if (files && files.length > 0) {
                movedTargets = await this.handleFiles({
                    files,
                    dto,
                    form,
                });
            }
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
            // throw new Error('test');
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

    /**
     * @author Sutthipong Tangmongkhoncharoen(24008)
     * @since 2026-12-08
     * @description safety ตั้่งค่า flow สำหรับการอนุมัติสารเคมี
     */
    private async safetySetFlow(form: FormDto, dto: ApproveDto) {
        // set efc step in the flow
        await this.flowService.updateFlow({
            condition: {
                ...form,
                CEXTDATA: '02',
            },
            VAPVNO: dto.EFC,
        });
        if (dto.NEW_CHEMICAL === true) {
            // set bp step in the flow
            await this.flowService.updateFlow({
                condition: {
                    ...form,
                    CEXTDATA: '04',
                },
                VAPVNO: dto.BP,
            });
            // set sem of bp step in the flow
            const bpSeq: SEQUENCEORG[] = await this.seqOrgService.search({
                EMPNO: dto.BP,
            });

            if (bpSeq.length === 0) {
                throw new Error(`No sequence org found for EMPNO: ${dto.BP}`);
            }
            const managerHasSem = bpSeq.find((seq) => seq.SPOSCODE1 === '30');
            let sem: string = managerHasSem ? managerHasSem.HEADNO : null;

            if (!managerHasSem) {
                // เอา orgno ทั้งหมด ไม่ซ้ำกัน
                const orgnos = bpSeq
                    .map((seq) => seq.VORGNO)
                    .filter(
                        (vorgno, index, self) => self.indexOf(vorgno) === index,
                    );
                let exists: boolean = false;
                // หาผู้จัดการ SEM จาก orgno ทั้งหมด
                while (!exists && orgnos.length > 0) {
                    const orgno = orgnos.shift();
                    const findSem = await this.seqOrgService.getByPosition({
                        VORGNO: orgno,
                        SPOSCODE: '30',
                    });
                    if (findSem && findSem.status) {
                        sem = findSem.data.EMPNO;
                        exists = true;
                    }
                }
            }
            // update flow with the found SEM
            await this.flowService.updateFlow({
                condition: {
                    ...form,
                    CEXTDATA: '05',
                },
                VAPVNO: sem,
            });
        }
    }

    private async lastApprove(form: FormDto, dto: ApproveDto) {
        try {
            const data = await this.repo.findOneByForm(form);
            if (!data) {
                throw new NotFoundException('Form not found');
            }
            const today = new Date();
            const ownerCode = data.OWNERCODE;
            const dataUpdateForm: IdataUpdateForm = {
                ...form,
                AMEC_SDS_ID: data.AMEC_SDS_ID || null,
                REVISION: data.MASTER ? nextRevision(data.MASTER.REV) : '*',
                LAYOUT_FILE: data.LAYOUT.FILE_ID,
                RECEIVED_SDS_DATE: today,
                EFFECTIVE_DATE: today,
            };
            // หากเป็นสารเคมีใหม่และยังไม่มี AMEC_SDS_ID ให้สร้างเรคคอร์ดใหม่ใน STY_CHEMICAL
            if (!data.AMEC_SDS_ID && data.NEW_CHEMICAL === 1) {
                const master: STY_CHEMICAL = await this.masterRepo.create({
                    RECEIVED_SDS_DATE: today,
                    EFFECTIVE_DATE: today,
                    PRODUCT_CODE: data.PRODUCT_CODE,
                    CHEMICAL_NAME: data.CHEMICAL_NAME,
                    VENDOR: data.VENDOR_NAME,
                    PUR_INCHARGE: data.PUR_INCHARGE,
                    UN_CLASS: data.CLASS,
                    REV: '*',
                    USER_CREATE: dto.EMPNO,
                });
                dataUpdateForm['AMEC_SDS_ID'] = master.AMEC_SDS_ID;
            }

            // เปลี่ยนสถานะไฟล์และสร้างลิงก์ใน STY_CHEMICAL_FILES
            for (const key of ['IMAGES', 'ORIGINAL_SDS', 'TRANSLATE_SDS', 'LAYOUT']) {
                if(key === 'LAYOUT' && data[key] && data[key].FILE_ID) {
                    await this.fileService.enable(data[key].FILE_ID, dto.EMPNO);
                    continue;
                }
                if(data[key] && Array.isArray(data[key])) {
                    for (const file of data[key]) {
                        if (file && file.FILE_ID) {
                            await this.fileService.enable(file.FILE_ID, dto.EMPNO);
                            await this.linkChemicalRepo.create({
                                AMEC_SDS_ID: dataUpdateForm.AMEC_SDS_ID,
                                FILE_ID: file.FILE_ID,
                            });
                        }
                    }
                }
                if (data[key] && data[key].FILE_ID) {
                    await this.fileService.enable(data[key].FILE_ID, dto.EMPNO);
                    await this.linkChemicalRepo.create({
                        AMEC_SDS_ID: dataUpdateForm.AMEC_SDS_ID,
                        FILE_ID: data[key].FILE_ID,
                    });
                }
            }
            // run revision master Chemical
            const dataRunRevision: IdataRunRevision = {
                USER_APPROVE: dto.EMPNO,
                APPROVE_DATE: today,
                REV: '*',
            };
            const dataMaster = await this.revRepo.findOneByCode('999999');
            const dataOwner = await this.revRepo.findOneByCode(ownerCode);
            const typeSection = await this.typeService.findOneByCode('CMS');
            if (!typeSection.status) {
                throw new Error(`Missing type section for code: CMS`);
            }
            const dataUpdateRevision: IdataRunRevision[] = [
                dataMaster,
                dataOwner,
            ].map((owner) => {
                if (!owner) {
                    return {
                        ...dataRunRevision,
                        OWNER: data.OWNER,
                        OWNERCODE: ownerCode,
                        TYPE: typeSection.data.TYPE_ID,
                        USER_CREATE: dto.EMPNO,
                    };
                }
                const revision = nextRevision(owner.REV);
                return {
                    ...owner,
                    ...dataRunRevision,
                    USER_UPDATE: dto.EMPNO,
                    UPDATE_DATE: today,
                    REV: revision,
                };
            });
            // อัปเดต STY_CHEMICAL_FORM (Chemical form data)
            const saveForm = await this.repo.create(dataUpdateForm);
            // console.log(saveForm);

            // อัปเดต STY_CHEMICAL_REV (Chemical section master)
            const saveRevision = await this.revRepo.create(dataUpdateRevision);
            // console.log(saveRevision);

            // STY_CHEMICAL_SECTION (Chemical section data)
            const saveSection = await this.sectionRepo.create({
                OWNER: data.OWNER,
                OWNERCODE: ownerCode,
                AMEC_SDS_ID: dataUpdateForm.AMEC_SDS_ID,
                RECEIVED_SDS_DATE: today,
                USED_FOR: data.USED_FOR,
                USED_AREA: data.USED_AREA,
                KEEPING_POINT: data.KEEPING_POINT,
                QTY: data.QTY,
                REC4052: 1,
                REC4054: 1,
                USER_CREATE: dto.EMPNO,
            });
            // console.log(saveSection);

            // STY_CHEMICAL_SECDETAIL (Chemical section detail)
            const saveSecDetail = await this.detailRepo.create({
                OWNER: data.OWNER,
                OWNERCODE: ownerCode,
                AMEC_SDS_ID: dataUpdateForm.AMEC_SDS_ID,
                QUANTITY_KG: data.QUANTITY_KG,
                QUANTITY_TYPE: data.QUANTITY_TYPE,
                LAYOUT_FILE: data.LAYOUT.FILE_ID,
                LAW: data.LAW,
                HEALTH: data.HEALTH,
                BEI: data.BEI,
                ENVIRONMENT: data.ENVIRONMENT,
                EVM_PARAMETER: data.EVM_PARAMETER,
                PPE: data.PPE,
                PPE_EQUIPMENT: data.PPE_EQUIPMENT,
                SPECIAL_CONTROLLER: data.SPECIAL_CONTROLLER,
                FIRE_EQUIPMENT: data.FIRE_EQUIPMENT,
                EFC_WASTE: data.EFC_WASTE,
                EFC_RESULT: data.EFC_RESULT,
                EFC_REASON: data.EFC_REASON,
                PUR_CODE: data.PUR_CODE,
                VENDOR: data.VENDOR,
                VENDOR_ADDRESS: data.VENDOR_ADDRESS,
                VENDOR_TAX_NO: data.VENDOR_TAX_NO,
                HAZARDOUS: data.HAZARDOUS,
                CAS_NO: data.CAS_NO,
                SUBSTANCE_NAME: data.SUBSTANCE_NAME,
                SUBSTANCE_WEIGHT: data.SUBSTANCE_WEIGHT,
                SUBSTANCE_TYPE: data.SUBSTANCE_TYPE,
                CARCINOGENS: data.CARCINOGENS,
                CARCINOGENS_DETAIL: data.CARCINOGENS_DETAIL,
                CARCINOGENS_TYPE: data.CARCINOGENS_TYPE,
                PACKING_MATERIAL: data.PACKING_MATERIAL,
                PACKING_TYPE: data.PACKING_TYPE,
                PACKING_TYPE_OTHER: data.PACKING_TYPE_OTHER,
                PACKING_UNIT: data.PACKING_UNIT,
            });
            // console.log(saveSecDetail);
        } catch (error) {
            throw error;
        }
    }
}
