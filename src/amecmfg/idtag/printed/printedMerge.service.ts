import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';

import { PDFDocument } from 'pdf-lib';
import { PDFParse } from 'pdf-parse';
import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { OrderInfo, PrintedService } from './printed.service';
import { PrintedExtractService } from './printedExtract.service';
import { resolveGhostscriptCommand } from 'src/common/helpers/file-pdf.helper';

@Injectable()
export class PrintedMergeService {
    constructor(
        @Inject(forwardRef(() => PrintedService))
        private readonly printed: PrintedService,
        private readonly extract: PrintedExtractService,
    ) {}

    async splitFiles(
        pdfDoc: PDFDocument,
        outputDirectory: string,
        pageCount: number,
        splitFilesData: {
            fileName: string;
            filePath: string;
            pageNumber: number;
            item: string;
            packing: string;
            process: string;
            drawing: string;
            fileMfgNo: OrderInfo[] | null;
        }[],
    ) {
        const splitStartTime = Date.now();
        for (let i = 1; i < pageCount; i++) {
            const singlePageDoc = await PDFDocument.create();
            const [copiedPage] = await singlePageDoc.copyPages(pdfDoc, [i]);
            singlePageDoc.addPage(copiedPage);
            const singlePageBytes = await singlePageDoc.save();
            const parser = new PDFParse({
                data: Buffer.from(singlePageBytes),
            });
            let parsedData;
            try {
                parsedData = await parser.getText();
                const textContent = parsedData.text;
                const tagData = textContent.split('\n');
                const tagNo = tagData[0].substring(0, 12).replace(/\s/g, '');
                const mfgno = this.extract.extractOrderEntries(textContent);
                const itemno = this.extract.extractItemPackingEntries(textContent);
                const process = this.extract.extractProcessListEntries(textContent);
                const dwgno = this.extract.extractDrawingEntries(textContent);
                const newFileName = `${tagNo}.pdf`;
                const outputPath = path.join(outputDirectory, newFileName);
                await fs.writeFile(outputPath, singlePageBytes);
                splitFilesData.push({
                    fileName: tagNo,
                    filePath: outputPath,
                    pageNumber: i,
                    item: itemno.item,
                    packing: itemno.itemPacking,
                    process: process,
                    drawing: dwgno,
                    fileMfgNo: mfgno,
                });
            } finally {
                await parser.destroy();
            }
        }
        await this.printed.writeLog(
            `Split ${splitFilesData.length} pages in ${this.printed.formatElapsedTime(splitStartTime)}`,
        );
        return splitFilesData;
    }

    async mergePdfsFast(filesData: { filePath: string }[], outputPath: string) {
        const mergedPdf = await PDFDocument.create();
        const BATCH_SIZE = 100;
        for (let i = 0; i < filesData.length; i += BATCH_SIZE) {
            const batchStartTime = Date.now();
            const batch = filesData.slice(i, i + BATCH_SIZE);
            const buffers = await Promise.all(batch.map((file) => fs.readFile(file.filePath)));
            for (const buffer of buffers) {
                const tempDoc = await PDFDocument.load(buffer);
                const [copiedPage] = await mergedPdf.copyPages(tempDoc, [0]);
                mergedPdf.addPage(copiedPage);
            }
            await this.printed.writeLog(
                `Merged batch ${i / BATCH_SIZE + 1} (${batch.length} files) in ${this.printed.formatElapsedTime(batchStartTime)}`,
            );
        }

        const mergedPdfBytes = await mergedPdf.save({ useObjectStreams: true });
        await fs.writeFile(outputPath, mergedPdfBytes);
    }

    async compressPdfWithGhostscript(inputPath: string, outputDir?: string) {
        const command = await resolveGhostscriptCommand();
        const parsedPath = path.parse(inputPath);
        const targetDir = outputDir || parsedPath.dir;
        const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const compressedPath = path.join(
            targetDir,
            `${parsedPath.name}.compressed-${uniqueSuffix}${parsedPath.ext}`,
        );

        try {
            await fs.access(inputPath, fs.constants.R_OK);
            const inputStat = await fs.stat(inputPath);
            await this.printed.writeLog(
                `[Ghostscript] input exists: ${inputPath}, size=${inputStat.size} bytes`,
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            await this.printed.writeLog(`[Ghostscript] input access failed: ${inputPath}`, message);
            throw new Error(`Ghostscript input not readable: ${inputPath} (${message})`);
        }

        try {
            await fs.access(targetDir, fs.constants.W_OK | fs.constants.X_OK);
            await this.printed.writeLog(
                `[Ghostscript] output directory writable: ${targetDir}`,
            );
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            await this.printed.writeLog(
                `[Ghostscript] output directory permission denied: ${targetDir}`,
                message,
            );
            throw new Error(
                `Ghostscript output directory not writable: ${targetDir} (${message})`,
            );
        }

        if (path.isAbsolute(command)) {
            try {
                await fs.access(command, fs.constants.X_OK);
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                await this.printed.writeLog(
                    `[Ghostscript] executable not accessible: ${command}`,
                    message,
                );
                throw new Error(
                    `Ghostscript executable missing or not executable: ${command} (${message})`,
                );
            }
        }

        await this.printed.writeLog(
            `[Ghostscript] starting compress: command=${command}, input=${inputPath}, output=${compressedPath}`,
        );

        const stdoutChunks: Buffer[] = [];
        const stderrChunks: Buffer[] = [];
        const parsedTimeout = Number(process.env.IDTAG_GS_TIMEOUT_MS);
        const gsTimeoutMs =
            Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 10 * 60 * 1000;

        await new Promise<void>((resolve, reject) => {
            let settled = false;
            const child = spawn(command, [
                ...[],
                '-sDEVICE=pdfwrite',
                '-dCompatibilityLevel=1.7',
                '-dNOPAUSE',
                '-dQUIET',
                '-dBATCH',
                `-dPDFSETTINGS=/ebook`,
                `-sOutputFile=${compressedPath}`,
                inputPath,
            ]);

            const timer = setTimeout(async () => {
                if (settled) return;
                settled = true;
                try {
                    child.kill('SIGKILL');
                } catch {
                    // ignore kill error
                }
                const timeoutMsg = `Ghostscript timed out after ${gsTimeoutMs} ms for ${inputPath}`;
                await this.printed.writeLog(`[Ghostscript] timeout`, timeoutMsg);
                reject(new Error(timeoutMsg));
            }, gsTimeoutMs);

            child.stdout?.on('data', (chunk) => stdoutChunks.push(Buffer.from(chunk)));
            child.stderr?.on('data', (chunk) => stderrChunks.push(Buffer.from(chunk)));
            child.on('error', async (error) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                await this.printed.writeLog(
                    `[Ghostscript] spawn error: ${error.message}`,
                    error.stack ?? error.message,
                );
                reject(error);
            });
            child.on('close', async (code) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                const stdoutText = Buffer.concat(stdoutChunks).toString().trim();
                const stderrText = Buffer.concat(stderrChunks).toString().trim();

                if (stdoutText) {
                    await this.printed.writeLog(`[Ghostscript] stdout: ${stdoutText}`);
                }
                if (stderrText) {
                    await this.printed.writeLog(`[Ghostscript] stderr: ${stderrText}`);
                }

                if (code === 0) {
                    try {
                        const compressedStat = await fs.stat(compressedPath);
                        await this.printed.writeLog(
                            `[Ghostscript] output created: ${compressedPath}, size=${compressedStat.size} bytes`,
                        );
                        if (compressedStat.size === 0) {
                            throw new Error(
                                `Ghostscript created an empty output file: ${compressedPath}`,
                            );
                        }
                        resolve();
                        return;
                    } catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        await this.printed.writeLog(
                            `[Ghostscript] output validation failed: ${compressedPath}`,
                            message,
                        );
                        reject(new Error(message));
                        return;
                    }
                }

                const errorText = stderrText || `exit code ${code}`;
                await this.printed.writeLog(
                    `[Ghostscript] exit code ${code}, failed output=${compressedPath}`,
                    errorText,
                );
                reject(new Error(`Ghostscript exited with code ${code}: ${errorText}`));
            });
        });

        return compressedPath;
    }
}
