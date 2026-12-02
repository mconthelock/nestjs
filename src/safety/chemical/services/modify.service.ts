import { Injectable } from '@nestjs/common';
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
        protected readonly flowService: FlowService,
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
}
