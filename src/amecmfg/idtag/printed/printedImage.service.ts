import * as fs from 'fs/promises';
import * as path from 'path';
import { degrees, rgb, PDFDocument, PDFImage, PDFPage, PDFFont } from 'pdf-lib';
import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { compressDimension } from 'src/common/helpers/resize-image.helper';
import { writeLineBox } from 'src/common/helpers/file-pdf.helper';
import { PrintedService } from './printed.service';
import { IdTagRepository } from './idtag.repository';

export interface PreloadedImageAsset {
    bytes: Buffer;
    extension: string;
}
@Injectable()
export class PrintedImagesService {
    constructor(
        @Inject(forwardRef(() => PrintedService))
        private readonly printed: PrintedService,
        private readonly repo: IdTagRepository,
    ) {}

    private async resolvePdfRuntimeContext(filesId: number) {
        try {
            return {
                pdfDirectory: await this.printed.getCurrentPdfDirectory(),
                logFileName: undefined as string | undefined,
            };
        } catch {
            const fileData = await this.repo.findAllFiles({ FILES: filesId });
            if (!fileData || fileData.length === 0) {
                throw new Error(`File not found for FILES_ID ${filesId}`);
            }

            return this.printed.setPdfPath({
                schd_number: fileData[0].SCHDNUMBER,
                schd_txt: fileData[0].SCHDCHAR,
                schd_p: fileData[0].SCHDP,
                filedir: fileData[0].FILE_FOLDER,
                filename:
                    fileData[0].FILES_PARENT != null
                        ? fileData[0].FILE_NAME
                        : fileData[0].FILE_ONAME,
            });
        }
    }

    private async setImagePath(img: string) {
        const cleanImg = String(img ?? '').trim();
        if (!cleanImg) return null;
        const image = path.join(process.env.IDTAG_FILE_PATH, `images/`, cleanImg);
        const thumb = path.join(process.env.IDTAG_FILE_PATH, `thumbnail/`, cleanImg);
        const fileExists = await fs
            .access(thumb)
            .then(() => true)
            .catch(() => false);

        if (fileExists) {
            return thumb;
        }

        const chkImgExists = await fs
            .access(image)
            .then(() => true)
            .catch(() => false);
        if (!chkImgExists) return null;

        await fs.mkdir(path.dirname(thumb), { recursive: true });
        const imageBytes = await fs.readFile(image);
        const compressedBuffer = await compressDimension(imageBytes, 'image/jpeg', 500);
        const tmpThumb = `${thumb}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        try {
            await fs.writeFile(tmpThumb, compressedBuffer);
            await fs.rename(tmpThumb, thumb);
        } catch (error) {
            await fs.rm(tmpThumb, { force: true }).catch(() => undefined);
            const createdByConcurrentJob = await fs
                .access(thumb)
                .then(() => true)
                .catch(() => false);
            if (!createdByConcurrentJob) {
                throw error;
            }
        }
        return thumb;
    }

    async resolveThumbnailPath(img: string): Promise<string | null> {
        return this.setImagePath(img);
    }

    async preloadImageAssets(
        imageNames: string[],
        concurrency = 6,
    ): Promise<Map<string, PreloadedImageAsset>> {
        const uniqueNames = Array.from(new Set(imageNames.filter(Boolean)));
        const assetMap = new Map<string, PreloadedImageAsset>();
        const batchSize = Math.max(1, concurrency);

        for (let i = 0; i < uniqueNames.length; i += batchSize) {
            const batch = uniqueNames.slice(i, i + batchSize);
            await Promise.all(
                batch.map(async (imgName) => {
                    try {
                        const thumbPath = await this.setImagePath(imgName);
                        if (!thumbPath) return;
                        const bytes = await fs.readFile(thumbPath);
                        const extension = path.extname(thumbPath).toLowerCase();
                        assetMap.set(imgName, { bytes, extension });
                    } catch (error) {
                        await this.printed.writeLog(
                            `Error preloading image ${imgName}`,
                            error instanceof Error ? error.message : String(error),
                        );
                    }
                }),
            );
        }

        return assetMap;
    }

    private detectImageFormat(bytes: Buffer, extension: string): 'jpeg' | 'png' | null {
        if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
            return 'jpeg';
        }
        if (
            bytes.length >= 4 &&
            bytes[0] === 0x89 &&
            bytes[1] === 0x50 &&
            bytes[2] === 0x4e &&
            bytes[3] === 0x47
        ) {
            return 'png';
        }
        if (['.jpg', '.jpeg'].includes(extension)) return 'jpeg';
        if (extension === '.png') return 'png';
        return null;
    }

    async embedImageAsset(
        pdfDoc: PDFDocument,
        asset: PreloadedImageAsset,
    ): Promise<PDFImage | null> {
        const format = this.detectImageFormat(asset.bytes, asset.extension);
        if (format === 'jpeg') {
            return pdfDoc.embedJpg(asset.bytes);
        }
        if (format === 'png') {
            return pdfDoc.embedPng(asset.bytes);
        }
        return null;
    }

    async drawImageOnPage(
        page: PDFPage,
        embeddedImage: PDFImage,
        text: string,
        font?: PDFFont,
    ): Promise<void> {
        const opt = {
            pdfpage: page,
            fontstyle: font,
            fontsize: 14,
            drawBorder: {
                color: rgb(0, 0, 0),
                width: 1,
            },
            text: '',
            boxX: 283,
            boxY: 685,
            boxWidth: 270,
            boxHeight: 100,
            align: 'left',
        };
        await writeLineBox(opt);

        const imgHeight = 100;
        const imgWidth = Math.ceil((embeddedImage.width / embeddedImage.height) * imgHeight);
        const imgX = 270 - imgWidth + 283;
        const imgY = 79;

        page.drawImage(embeddedImage, {
            x: imgX,
            y: imgY,
            width: imgWidth,
            height: imgHeight,
        });

        const labelGap = 5;
        const labelWidth = 20;
        const labelHeight = imgHeight;
        const labelX = imgX - labelGap - labelWidth;
        const labelY = imgY;

        page.drawRectangle({
            x: labelX,
            y: labelY,
            width: labelWidth,
            height: labelHeight,
            borderWidth: 1,
            borderColor: rgb(0, 0, 0),
        });

        page.drawText(text, {
            x: labelX + 13,
            y: labelY + 15,
            size: 14,
            ...(font ? { font } : {}),
            color: rgb(0, 0, 0),
            rotate: degrees(90),
        });
    }

    async putImages(filesId: number) {
        const putImagesStartTime = Date.now();
        const runtimeContext = await this.resolvePdfRuntimeContext(filesId);
        const imageData = await this.repo.findAllImage({
            filters: [
                { field: 'FILES_ID', op: 'eq', value: filesId },
                { field: 'PAGE_IMG', op: 'isNull' },
            ],
        });

        if (imageData.length === 0) {
            await this.printed.writeLog(
                `No images to put in PDF for FILES_ID ${filesId}`,
                undefined,
                runtimeContext.logFileName,
            );
            return;
        }

        const updatedPageNums: number[] = [];
        for (const img of imageData) {
            try {
                if (!img.DWG_IMG) continue;
                const imagePath = await this.setImagePath(img.DWG_IMG);
                if (imagePath == null) continue;

                const pdfPath = path.join(runtimeContext.pdfDirectory, `${img.PAGE_TAG}.pdf`);
                await this.embedImageToPdf(
                    pdfPath,
                    imagePath,
                    `${img.DWG_WEIGHT == null ? 0 : img.DWG_WEIGHT} ${img.DWG_WEIGHT_UNIT}/${img.DWG_UNIT}`,
                );
                updatedPageNums.push(img.PAGE_NUM);
            } catch (error) {
                await this.printed.writeLog(
                    `Error processing image for tag ${img.PAGE_TAG}`,
                    error instanceof Error ? error.message : '',
                    runtimeContext.logFileName,
                );
            }
        }

        if (updatedPageNums.length) {
            await this.repo.bulkUpdatePagesByPageNums(filesId, updatedPageNums, {
                PAGE_IMG: '1',
            });
        }

        await this.printed.writeLog(
            `Put ${updatedPageNums.length}/${imageData.length} images in PDF in ${this.printed.formatElapsedTime(putImagesStartTime)}`,
            undefined,
            runtimeContext.logFileName,
        );
    }

    private async embedImageToPdf(pdfPath: string, imagePath: string, text: string) {
        const pdfBytes = await fs.readFile(pdfPath);
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const [page] = pdfDoc.getPages();
        if (!page) {
            throw new Error(`PDF file has no pages: ${pdfPath}`);
        }

        const opt = {
            pdfpage: page,
            fontsize: 14,
            drawBorder: {
                color: rgb(0, 0, 0),
                width: 1,
            },
            text: '',
            boxX: 283,
            boxY: 685,
            boxWidth: 270,
            boxHeight: 100,
            align: 'left',
        };
        await writeLineBox(opt);
        const imageBytes = await fs.readFile(imagePath);
        const extension = path.extname(imagePath).toLowerCase();
        const embeddedImage = ['.jpg', '.jpeg'].includes(extension)
            ? await pdfDoc.embedJpg(imageBytes)
            : extension === '.png'
              ? await pdfDoc.embedPng(imageBytes)
              : null;

        if (!embeddedImage) {
            throw new Error(`Unsupported image type: ${extension}`);
        }

        const imgHeight = 100;
        const imgWidth = Math.ceil((embeddedImage.width / embeddedImage.height) * imgHeight);

        const imgX = 270 - imgWidth + 283;
        const imgY = 79;
        page.drawImage(embeddedImage, {
            x: imgX,
            y: imgY,
            width: imgWidth,
            height: imgHeight,
        });

        const labelGap = 5;
        const labelWidth = 20;
        const labelHeight = imgHeight;
        const labelX = imgX - labelGap - labelWidth;
        const labelY = imgY;
        page.drawRectangle({
            x: labelX,
            y: labelY,
            width: labelWidth,
            height: labelHeight,
            borderWidth: 1,
            borderColor: rgb(0, 0, 0),
        });

        page.drawText(text, {
            x: labelX + 13,
            y: labelY + 15,
            size: 14,
            color: rgb(0, 0, 0),
            rotate: degrees(90),
        });
        await fs.writeFile(pdfPath, await pdfDoc.save());
    }
}
