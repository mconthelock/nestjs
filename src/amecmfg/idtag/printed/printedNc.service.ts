import * as fs from 'fs/promises';
import * as path from 'path';
import * as dayjsModule from 'dayjs';
const dayjs = (dayjsModule as any).default ?? (dayjsModule as any);

import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { exportExcel } from 'src/common/helpers/file-excel.helper';
import { MailService } from 'src/common/services/mail/mail.service';
import { IdTagRepository } from './idtag.repository';
import { filesData, PrintedService } from './printed.service';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { writeLineBox } from 'src/common/helpers/file-pdf.helper';
import { PrintedMergeService } from './printedMerge.service';
import { buildNcDetailEmailTemplate } from './templates/nc-detail-email.template';

@Injectable()
export class PrintedNcService {
    constructor(
        @Inject(forwardRef(() => PrintedService))
        private readonly printed: PrintedService,
        private readonly merge: PrintedMergeService,
        private readonly repo: IdTagRepository,
        private readonly mail: MailService,
    ) {}

    //Job scheduling for NC Detail
    async notifyNcDetail() {
        const templatePath = path.join(
            process.env.IDTAG_FILE_PATH,
            `templates/NC Detail Template.xlsx`,
        );
        const exportFileName = `NC Detail ${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;
        const data = await this.repo.findAllNc({
            filters: [{ field: 'TASKNAME', op: 'isNull' }],
        });

        try {
            const attachment = await exportExcel({
                templatePath,
                filename: exportFileName,
                data,
            });

            const mailSent = await this.mail.sendMail({
                to: 'chalorms@MitsubishiElevatorAsia.co.th',
                subject: `NC Detail Report - ${dayjs().format('YYYY-MM-DD')}`,
                html: buildNcDetailEmailTemplate({
                    reportDate: dayjs().format('YYYY-MM-DD'),
                }),
                attachments: [
                    {
                        filename: exportFileName,
                        content: attachment,
                    },
                ],
            });
            // console.log(mailSent);
        } catch (error) {
            throw new Error(
                `Error generating NC Detail Excel: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    async processNcDetail() {
        const data = await this.repo.findAllNc({
            filters: [
                { field: 'TASKNAME', op: 'isNotNull' },
                { field: 'PAGE_NC', op: 'eq', value: '0' },
            ],
        });
        try {
            if (!data.length) return;

            const grouped = new Map<number, any[]>();
            for (const row of data) {
                const group = grouped.get(row.FILES_ID) || [];
                group.push(row);
                grouped.set(row.FILES_ID, group);
            }

            for (const [filesId, item] of grouped) {
                const dbData: filesData = {
                    bmdate: item[0].SCHDDATE,
                    folder: item[0].FILE_FOLDER,
                    originalfilename: `${item[0].FILE_ONAME.replace(/\.pdf$/i, '')}(${item[0].TASKNAME}).pdf`,
                    filename: item[0].FILE_ONAME,
                    pageCount: item.length,
                    schd_number: item[0].SCHDNUMBER,
                    schd_txt: item[0].SCHDCHAR,
                    schdp: item[0].SCHDP,
                    parentFileId: filesId,
                };
                const tagData = await this.printed.saveTagsData(dbData);

                await this.repo.updateFiles({
                    FILES: filesId,
                    FILE_PRINTEDPAGE: item[0].FILE_PRINTEDPAGE + item.length,
                });

                const pdfContext = await this.printed.setPdfPath({
                    ...dbData,
                    schd_p: item[0].SCHDP,
                    filedir: item[0].FILE_FOLDER,
                    filename: item[0].FILE_ONAME,
                });

                const parentPdfPath = path.join(pdfContext.pdfDirectory, item[0].FILE_ONAME);
                const parentPdfBytes = await fs.readFile(parentPdfPath);
                const parentPdfDoc = await PDFDocument.load(parentPdfBytes);
                const childPdfDoc = await PDFDocument.create();
                const helveticaFont = await childPdfDoc.embedFont(StandardFonts.Helvetica);

                const processedPageNums: number[] = [];
                for (const row of item) {
                    const pageIndex = Number(row.PAGE_NUM) - 1;
                    try {
                        const [copiedPage] = await childPdfDoc.copyPages(parentPdfDoc, [pageIndex]);
                        childPdfDoc.addPage(copiedPage);
                        await writeLineBox({
                            pdfpage: copiedPage,
                            fontstyle: helveticaFont,
                            fontsize: 14,
                            boxHeight: 15,
                            text: `${row.TAGMARK ?? ''}`,
                            align: 'right',
                            boxX: 260,
                            boxY: 790,
                            boxWidth: 300,
                        });
                        processedPageNums.push(Number(row.PAGE_NUM));
                    } catch (error) {
                        await this.printed.writeLog(
                            `Error processing NC Data for tag ${row.PAGE_TAG} (page ${row.PAGE_NUM})`,
                            error instanceof Error ? error.message : String(error),
                            pdfContext.logFileName,
                        );
                    }
                }

                await this.repo.bulkUpdatePagesByPageNums(filesId, processedPageNums, {
                    FILES_ID: tagData.FILES,
                    PAGE_NC: '1',
                });
                await this.repo.updateFiles({
                    FILES: tagData.FILES,
                    FILE_STATUS: 2,
                });

                const finalFilePath = path.join(pdfContext.pdfDirectory, dbData.originalfilename);
                const tempFilePath = path.join(
                    pdfContext.pdfDirectory,
                    `.tmp-nc-${Date.now()}-${dbData.originalfilename}`,
                );
                const childBytes = await childPdfDoc.save({ useObjectStreams: true });
                await fs.writeFile(tempFilePath, childBytes);
                await fs.rename(tempFilePath, finalFilePath);
                await this.printed.writeLog(
                    `Created NC Detail PDF (${processedPageNums.length} pages) for ${dbData.originalfilename}`,
                    undefined,
                    pdfContext.logFileName,
                );
            }
        } catch (error) {
            throw new Error(
                `Error processing NC Detail: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    async embedNCToPdf(pdfPath: string, ncData: string) {
        const pdfBytes = await fs.readFile(pdfPath);
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const [page] = pdfDoc.getPages();
        const opt = {
            pdfpage: page,
            fontsize: 14,
            boxHeight: 15,
        };

        await writeLineBox({
            ...opt,
            text: `${ncData}`,
            align: 'right',
            boxX: 260,
            boxY: 790,
            boxWidth: 300,
            // drawBorder: {
            //     color: rgb(0.9, 0.9, 0.9),
            //     width: 0.5,
            //     bgColor: rgb(1, 0.9, 0.9),
            // },
        });
        await fs.writeFile(pdfPath, await pdfDoc.save());
    }
}
