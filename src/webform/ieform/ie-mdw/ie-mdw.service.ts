import { Injectable } from '@nestjs/common';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';
import { ApproveIemdwDto } from './dto/approve-ie-mdw.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormService } from 'src/webform/form/form.service';
import { MailService } from 'src/common/services/mail/mail.service';
import { IEMDWFormRepository } from './iemdw_form/iemdw_form.repository';
import { log } from 'console';
import { formatDate } from 'src/common/utils/dayjs.utils';

@Injectable()
export class IeMdwService {
    constructor(
        protected readonly doactionService: DoactionFlowService,
        protected readonly formService: FormService,
        private readonly mailService: MailService,
        private readonly repoform: IEMDWFormRepository,
    ) {}
    create(createIeMdwDto: CreateIeMdwDto) {
        return 'This action adds a new ieMdw';
    }

    async approve(dto: ApproveIemdwDto, ip: string) {
        try {
            const { ACTION, EMPNO } = dto;
            const form = {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            };
            // const resact = await this.doactionService.doAction(
            //     {
            //         ...form,
            //         ACTION: ACTION,
            //         EMPNO: EMPNO,
            //     },
            //     ip,
            // );
            // const cst = await this.formService.getFormStatus({ ...form });
            // if (cst == '2') {
            const data = await this.repoform.findByCondition({ ...form });
            console.log(data);
            const period = String(data[0]?.MONMDW ?? '');

            const display = formatDate(
                `${period.substring(0, 4)}-${period.substring(4, 6)}-01`,
                "MMM 'YY",
            );
            const subject = 'MDW Monthly report of ' + display;
            let html = '';
            const from = 'webflow_admin@MitsubishiElevatorAsia.co.th';
            html = `<div style="font-family: Arial, Tahoma, sans-serif; font-size: 14px; line-height: 1.45; color: #000000;">
  <p style="margin: 0 0 14px 0; font-size: 15px; font-weight: bold;">
    <span>Report of </span><span style="color: #0000FF; font-weight: bold;">${display}</span>
  </p>
  <p style="margin: 0 0 14px 0;">
    <span>Automatic sharing MDW monthly and SR report</span><br />
    <span>Please follow report by attach link.</span>
  </p>

</div>`;

            console.log(subject);

            // }
        } catch (error) {
            throw new Error('Approve IE-MDW Form Error: ' + error.message);
        }
    }

    findAll() {
        return `This action returns all ieMdw`;
    }

    findOne(id: number) {
        return `This action returns a #${id} ieMdw`;
    }

    update(id: number, updateIeMdwDto: UpdateIeMdwDto) {
        return `This action updates a #${id} ieMdw`;
    }

    remove(id: number) {
        return `This action removes a #${id} ieMdw`;
    }
}
