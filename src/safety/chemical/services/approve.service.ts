import { Injectable } from '@nestjs/common';
import { ApproveDto } from '../dto/form.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { FlowService } from 'src/webform/flow/flow.service';
import { SequenceOrgService } from 'src/webform/sequence-org/sequence-org.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';

import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';

import { FormRepository } from '../repository/form.repository';

@Injectable()
export class ApproveService {
    constructor(
        private readonly flowService: FlowService,
        private readonly seqOrgService: SequenceOrgService,
        private readonly doactionService: DoactionFlowService,
        private readonly repo: FormRepository,
    ) {}

    async approve(dto: ApproveDto, ip: string) {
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
                default:
                    break;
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
