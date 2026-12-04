import { Injectable } from '@nestjs/common';
import { createMailTransporter } from 'src/common/helpers/mailer.helper';
import { SendMailDto } from './dto/send-mail.dto';
import {
    renderMailTemplate,
    resolveMailAssetPath,
} from 'src/common/helpers/mail-template.helper';

const BRAND_LOGO_CID = 'brand-logo';
const BRAND_LOGO_ASSET = 'assets/webflow-logo.png';

@Injectable()
export class MailService {
    async sendMail(dto: SendMailDto) {
        const transporter = createMailTransporter(
            dto.host || process.env.MAIL_HOST,
            dto.port || process.env.MAIL_PORT,
        );
        // const bcc = dto.bcc
        //   ? Array.isArray(dto.bcc)
        //     ? [...dto.bcc, process.env.MAIL_ADMIN]
        //     : [dto.bcc, process.env.MAIL_ADMIN]
        //   : [process.env.MAIL_ADMIN];
        const html =
            dto.html ??
            (dto.template
                ? await renderMailTemplate(dto.template, dto.context)
                : '<b>No Content</b>');

        const attachments = [...(dto.attachments ?? [])];
        if (
            html.includes(`cid:${BRAND_LOGO_CID}`) &&
            !attachments.some((att) => att.cid === BRAND_LOGO_CID)
        ) {
            const logoPath = resolveMailAssetPath(BRAND_LOGO_ASSET);
            if (logoPath) {
                attachments.push({
                    filename: 'webflow-logo.png',
                    path: logoPath,
                    cid: BRAND_LOGO_CID,
                });
            }
        }

        return await transporter.sendMail({
            from: dto.from || process.env.MAIL_FROM,
            to: dto.to,
            subject: dto.subject || 'No Subject',
            html,
            cc: dto.cc,
            bcc: dto.bcc,
            attachments: attachments.length ? attachments : undefined,
        });
    }
}
