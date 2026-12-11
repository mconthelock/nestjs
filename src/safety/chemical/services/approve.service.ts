import { Injectable } from '@nestjs/common';
import { ApproveDto } from '../dto/form.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { FlowService } from 'src/webform/flow/flow.service';
import { SequenceOrgService } from 'src/webform/sequence-org/sequence-org.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';

import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';

import { FormRepository } from '../repository/form.repository';
import { FormService } from './form.service';
import { StyFilesService } from 'src/gpreport/sty-files/sty-files.service';
import { StyFormFilesRepository } from 'src/gpreport/sty-form-files/sty-form-files.repository';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { RevRepository } from '../repository/rev.repository';
import { DeleteFlowStepService } from 'src/webform/flow/delete-flow-step.service';
import { deleteFile } from 'src/common/utils/files.utils';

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
        private readonly seqOrgService: SequenceOrgService,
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
                        EFC_REASON: dto.EFC_REASON,
                        EFC_RESULT: dto.EFC_RESULT,
                        EFC_WASTE: dto.EFC_WASTE,
                    });
                    break;
                case '04':
                    await this.repo.create({
                        ...form,
                        PUR_CODE: dto.PUR_CODE,
                        PUR_INCHARGE: dto.PUR_INCHARGE,
                        PRODUCT_CODE: dto.PRODUCT_CODE,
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
                        BEI: dto.BEI,
                        ENVIRONMENT: dto.ENVIRONMENT,
                        EVM_PARAMETER: dto.EVM_PARAMETER,
                        PPE: dto.PPE,
                        PPE_EQUIPMENT: dto.PPE_EQUIPMENT,
                        SPECIAL_CONTROLLER: dto.SPECIAL_CONTROLLER,
                        FIRE_EQUIPMENT: dto.FIRE_EQUIPMENT,
                        CLASS: dto.CLASS,
                        HAZARDOUS: dto.HAZARDOUS,
                        CARCINOGENS: dto.CARCINOGENS,
                        CAS_NO: dto.CAS_NO,
                        SUBSTANCE_NAME: dto.SUBSTANCE_NAME,
                        SUBSTANCE_WEIGHT: dto.SUBSTANCE_WEIGHT,
                        SUBSTANCE_TYPE: dto.SUBSTANCE_TYPE,
                        CARCINOGENS_DETAIL: dto.CARCINOGENS_DETAIL,
                        CARCINOGENS_TYPE: dto.CARCINOGENS_TYPE,
                    });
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
}
