import { Injectable } from '@nestjs/common';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';
import { ApproveIemdwDto } from './dto/approve-ie-mdw.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormService } from 'src/webform/form/form.service';
import { MailService } from 'src/common/services/mail/mail.service';
import { IEMDWFormRepository } from './iemdw_form/iemdw_form.repository';
import { IetsFormRepository } from '../ie-ts/iets_form/iets_form.repository';
import { FormmstRepository } from 'src/webform/formmst/formmst.repository';
import { log } from 'console';
import { formatDate } from 'src/common/utils/dayjs.utils';
import { url } from 'inspector/promises';

@Injectable()
export class IeMdwService {
    constructor(
        protected readonly doactionService: DoactionFlowService,
        protected readonly formService: FormService,
        private readonly mailService: MailService,
        private readonly repoform: IEMDWFormRepository,
        private readonly repoiets: IetsFormRepository,
        private readonly repofrmst: FormmstRepository,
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
            const resact = await this.doactionService.doAction(
                {
                    ...form,
                    ACTION: ACTION,
                    EMPNO: EMPNO,
                },
                ip,
            );
            const cst = await this.formService.getFormStatus({ ...form });
            if (cst == '2') {
                const data = await this.repoform.findByCondition({ ...form });
                const formno = await this.formService.getFormno({ ...form });
                const jun = `${data[0]?.MONMDW.slice(0, 4)}/${data[0]?.MONMDW.slice(4, 6)}`;
                const iets = await this.repoiets.getDataFinishByJun(jun);
                const iemdwfrmmst = await this.repofrmst.findByVanameAll('IE-MDW');
                const ietsfrmmst = await this.repofrmst.findByVanameAll('IE-TS');

                let ietslist = '';
                if (iets && iets.length > 0) {
                    const items: string[] = [];

                    for (const item of iets) {
                        const formts = {
                            NFRMNO: item.NFRMNO,
                            VORGNO: item.VORGNO,
                            CYEAR: item.CYEAR,
                            CYEAR2: item.CYEAR2,
                            NRUNNO: item.NRUNNO,
                        };
                        const ietsformNo = await this.formService.getFormno({ ...formts });

                        // ปรับ URL ของลิงก์ให้ตรงกับ route / query ของระบบจริง
                        const strformurl = new URLSearchParams({
                            no: String(formts.NFRMNO ?? ''),
                            orgNo: String(formts.VORGNO ?? ''),
                            y: String(formts.CYEAR ?? ''),
                            y2: String(formts.CYEAR2 ?? ''),
                            runNo: String(formts.NRUNNO ?? ''),
                            empno: String(EMPNO ?? ''),
                        });
                        const formUrl = `${ietsfrmmst[0]?.VFORMPAGE}&${strformurl.toString()}`;
                        items.push(
                            `<p><div><a href="${formUrl}">${String(ietsformNo ?? '')}</a></div></p>`,
                        );
                    }

                    ietslist = items.join('');
                }

                const strurl = new URLSearchParams({
                    no: String(form.NFRMNO ?? ''),
                    orgNo: String(form.VORGNO ?? ''),
                    y: String(form.CYEAR ?? ''),
                    y2: String(form.CYEAR2 ?? ''),
                    runNo: String(form.NRUNNO ?? ''),
                    empno: String(EMPNO ?? ''),
                });

                const url = `${iemdwfrmmst[0]?.VFORMPAGE}&${strurl.toString()}`;
                //console.log(data);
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
  <p style="margin: 0 0 14px 24px;">
  <span>MDW Report</span>
    <div style="margin: 0 0 14px 40px;">
  <span></span><a href="${url}" target="_blank" rel="noopener">${formno}</a></span></div>
 </p><br />
   <p style="margin: 0 0 14px 24px;">
  <span>TS Adjust by IE Accept</span>
  <div style="margin: 0 0 14px 40px;">${ietslist}</div>
 </p>
   </p>
   <br/> <br/>
   <div>https://amecweb.mitsubishielevatorasia.co.th/dailymanhrs/Home_Controller</div>
   <div>Best Regards,</div>
   <div>IE / PID MDW 's Controller</div>
    <div>Tel : 2171</div>
    </div>`;

                // console.log(subject);
                this.mailService.sendMail({
                    from: from,
                    to: 'bundit@MitsubishiElevatorAsia.co.th;kanittha@MitsubishiElevatorAsia.co.th',
                    subject,
                    html,
                    cc: '',
                });
            }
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
