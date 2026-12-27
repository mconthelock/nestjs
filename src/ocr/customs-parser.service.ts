import { Injectable } from '@nestjs/common';
import {
    CustomsDetailItem,
    CustomsHeader,
    OpenThaiExtractResponse,
    ParsedCustomsResult,
    TaxSummaryPair,
} from './customs-declaration.interface';

@Injectable()
export class CustomsParserService {
    parse(ocr: OpenThaiExtractResponse): ParsedCustomsResult {
        const page1Text = ocr.pages?.[0]?.text ?? ocr.text ?? '';
        const header = this.parseHeader(page1Text);

        const details: CustomsDetailItem[] = [];
        let runningItemNo = 1;

        for (const p of ocr.pages ?? []) {
            const pageItems = this.parsePageDetails(p.text, p.page, runningItemNo);
            details.push(...pageItems);
            runningItemNo += pageItems.length;
        }

        const nonBoiItems = details.filter((item) => !item.is_boi);
        const nonBoiVatBaseTotal = this.round2(
            nonBoiItems.reduce((sum, item) => sum + item.vat_base, 0),
        );
        const nonBoiVatTotalB = this.round2(
            nonBoiItems.reduce((sum, item) => sum + item.vat_amount, 0),
        );
        const headerVatA = header.tax_summary.vat.tax_amount;

        return {
            header,
            details,
            summary: {
                header_vat_a: headerVatA,
                non_boi_vat_base_total: nonBoiVatBaseTotal,
                non_boi_vat_total_b: nonBoiVatTotalB,
                diff_b_minus_a: this.round2(nonBoiVatTotalB - headerVatA),
                total_items: details.length,
                non_boi_count: nonBoiItems.length,
                boi_count: details.length - nonBoiItems.length,
            },
        };
    }

    /**
     * ส่วนที่ 1: แกะ Header ครบทุก Column จากหน้าแรก
     */
    private parseHeader(text: string): CustomsHeader {
        // ตัดเฉพาะส่วน Header (ก่อนถึงตารางรายการสินค้า)
        const headerText = text.split(/\nราย\s+ประเภทพิกัด/)[0] ?? text;

        // 1. Metadata & Broker
        const printedDatetime =
            headerText.match(/Printed\s+Date\/Time\s*:\s*([^\n]+)/i)?.[1]?.trim() ?? null;
        const brokerMatch = headerText.match(
            /^(.+?)\s+AEO\s+RefNo\.?\s*([A-Z0-9]+)\s+Tel\.?\s*([^\n]+)/im,
        );
        const formNo = headerText.match(/(กศก\.\d+\/\d+)/)?.[1] ?? null;

        // 2. Declaration Info
        const declarationTypeCode = headerText.match(/ประเภทใบขนฯ\s*(\d+)/)?.[1] ?? null;
        const declarationTypeName =
            headerText.match(/(ใบขนสินค้าขาเข้า|ใบขนสินค้าขาออก)/)?.[1] ?? null;
        const declarationNo = headerText.match(/เลขท[ีี่]ใบขนฯ\s*([A-Z0-9]+)/i)?.[1] ?? null;

        // 3. Importer Info
        const taxBranchMatch = headerText.match(/\b(\d{13})\s+(\d{5,6})\b/);
        const importerNameEn =
            headerText.match(/^([A-Z0-9\s.,&()-]+CO\.,?\s*LTD\.?)/m)?.[1]?.trim() ?? null;
        const importerNameTh = headerText.match(/^(บริษัท\s+[^\n]+)/m)?.[1]?.trim() ?? null;

        const addrLine1 = headerText.match(/^(เลขท[ีี่]\s+[^\n]+)/m)?.[1]?.trim() ?? '';
        const addrLine2Raw = headerText.match(/^(ตำบล[^\n]+)/m)?.[1]?.trim() ?? '';
        const addrLine2 = addrLine2Raw.split(/Tel\./i)[0].trim();
        const importerAddress = [addrLine1, addrLine2].filter(Boolean).join(' ') || null;

        const importerTel = headerText.match(/Tel\.\s*([\d-]+)/i)?.[1]?.trim() ?? null;
        const importerFax = headerText.match(/Fa[xY]\s*([\d-]+)/i)?.[1]?.trim() ?? null;

        // ใบอนุญาตนำเข้า
        const permitLine1 =
            headerText
                .match(/ใบอนุญาตนำเข้าหรือหนังสือรับรอง\s*([^\n]+)/)?.[1]
                ?.split(/รวมท[ั้ัง]+/)[0]
                ?.trim() ?? '';
        const permitLine2 =
            headerText.match(/^(\d{2}\/\d{2}\/\d{4}\s+\d{10,})/m)?.[1]?.trim() ?? '';
        const importPermits = [permitLine1, permitLine2].filter(Boolean).join(' ') || null;

        // 4. Tax Summary Table (ค่าภาษีอากร + เงินประกัน)
        const taxSummary = {
            import_duty: this.extractTaxPair(headerText, /อากรขาเข้า/),
            excise_tax: this.extractTaxPair(headerText, /ภาษีสรรพสามิต/),
            interior_tax: this.extractTaxPair(headerText, /ภาษีเพ[ื่ือ]+มหาดไทย/),
            vat: this.extractTaxPair(headerText, /ภาษีมูลค่าเพ[ิ่ิม]+/),
            other_fees: this.extractTaxPair(headerText, /ภาษีและค่าธรรมเนียมอ[ื่ืน]+ๆ/),
            total: this.extractTaxPair(headerText, /รวมท[ั้ัง]+ส[ิ้ิน]+/),
        };

        // 5. Invoice & Payment
        const invFullMatch = headerText.match(
            /เลขท[ีี่]บัญชีราคาสินค้า\s*([A-Z0-9,\-\s]+?)(?:\s*:\s*(\d{2}\/\d{2}\/\d{4}))?(?:\n|$)/i,
        );
        const invoiceNumbers = invFullMatch
            ? invFullMatch[1]
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
            : [];
        const invoiceDate = invFullMatch?.[2] ? this.thaiDateToIso(invFullMatch[2]) : null;

        const blAwbNo = headerText.match(/\(([A-Z0-9]{8,})\)/)?.[1] ?? null;
        const paymentMethod = headerText.match(/Paym?ent\s+Method\s*=\s*([A-Z0-9]+)/i)?.[1] ?? null;
        const guaranteeMethod =
            headerText.match(/Guarantee\s*:\s*Method\s*=\s*([A-Z0-9]+)/i)?.[1] ?? null;

        const bankName = headerText.match(/(\d{3}-ธนาคาร[^\n]+)/)?.[1]?.trim() ?? null;
        const bankAccMatch = headerText.match(/[ชข][ื่ือ]+บัญชี\s*([^,\n]+?)[,\s]+สาขา\s*(\d+)/);
        const goodsSummaryDesc = headerText.match(/^([A-Z\s&]+PARTS[^\n]*)/m)?.[1]?.trim() ?? null;

        // 6. Transport, Packages, Countries & Port
        const voyageNo = headerText.match(/VOY\s*:\s*([A-Z0-9]+)/i)?.[1] ?? null;
        const vesselImportMatch = headerText.match(
            /^([A-Z0-9\s.-]+\((?:เรือ|เครื่องบิน|รถ)\))\s*(\d{2}\/\d{2}\/\d{4})/m,
        );
        const vesselName = vesselImportMatch?.[1]?.trim() ?? null;
        const importDate = vesselImportMatch?.[2] ? this.thaiDateToIso(vesselImportMatch[2]) : null;

        const pkgTextMatch = headerText.match(/^(\d+)\s+(PACKAGES?)\s*(\([^)]+\))/m);
        const packageQty = pkgTextMatch ? Number(pkgTextMatch[1]) : null;
        const packageUnit = pkgTextMatch?.[2] ?? null;
        const packageText = pkgTextMatch ? pkgTextMatch[0].trim() : null;

        // ประเทศกำเนิด / ประเทศต้นทาง เช่น 53260193 164 JAPAN JP JAPAN JP
        const countryMatch = headerText.match(
            /\b([A-Z]{3,})\s+([A-Z]{2})\s+([A-Z]{3,})\s+([A-Z]{2})\b/,
        );
        const portCode = headerText.match(/ท่าหรือท[ีี่]นำเข้า\s*(\d{4})/)?.[1] ?? null;
        const portName = headerText.match(/(สำนักงานศุลกากร[^\n]+)/)?.[1]?.trim() ?? null;

        const exRateMatch = headerText.match(/(1\s*[A-Z]{3}\s*[-=]\s*([\d,]+\.\d+)\s*[A-Z]{3})/);

        return {
            printed_datetime: printedDatetime,
            broker_name: brokerMatch?.[1]?.trim() ?? null,
            aeo_ref_no: brokerMatch?.[2]?.trim() ?? null,
            broker_tel: brokerMatch?.[3]?.trim() ?? null,
            form_no: formNo,
            declaration_type_code: declarationTypeCode,
            declaration_type_name: declarationTypeName,
            declaration_no: declarationNo,
            importer_name_en: importerNameEn,
            importer_name_th: importerNameTh,
            tax_id: taxBranchMatch?.[1] ?? null,
            branch_no: taxBranchMatch?.[2] ?? null,
            importer_address: importerAddress,
            importer_tel: importerTel,
            importer_fax: importerFax,
            import_permits: importPermits,
            tax_summary: taxSummary,
            invoice_numbers: invoiceNumbers,
            invoice_date: invoiceDate,
            bl_awb_no: blAwbNo,
            payment_method: paymentMethod,
            guarantee_method: guaranteeMethod,
            bank_name: bankName,
            bank_account_name: bankAccMatch?.[1]?.trim() ?? null,
            bank_branch: bankAccMatch?.[2]?.trim() ?? null,
            goods_summary_desc: goodsSummaryDesc,
            vessel_name: vesselName,
            voyage_no: voyageNo,
            import_date: importDate,
            package_qty: packageQty,
            package_unit: packageUnit,
            package_text: packageText,
            country_of_origin: countryMatch?.[1] ?? null,
            country_of_origin_code: countryMatch?.[2] ?? null,
            country_of_loading: countryMatch?.[3] ?? null,
            country_of_loading_code: countryMatch?.[4] ?? null,
            port_of_entry: portName,
            port_of_entry_code: portCode,
            exchange_rate_text: exRateMatch?.[1]?.replace('-', '=') ?? null,
            exchange_rate: exRateMatch?.[2] ? this.toNumber(exRateMatch[2]) : null,
        };
    }

    /**
     * ส่วนที่ 2: แกะ Detail ทุกแถวในแต่ละหน้า พร้อมแยก description_en, part_no, description_th
     */
    private parsePageDetails(
        pageText: string,
        pageNumber: number,
        startItemNo: number,
    ): CustomsDetailItem[] {
        const bodyText = pageText.split(/\nCIF\s*(?:รวม|THB)/i)[0];
        const lines = bodyText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);

        const itemStartPattern = /\b(\d{8})\s+([A-Z]{3})\s+([\d,]+\.\d{2})\b/;
        const startIndices: number[] = [];

        lines.forEach((line, idx) => {
            if (itemStartPattern.test(line)) {
                startIndices.push(idx);
            }
        });

        const items: CustomsDetailItem[] = [];
        for (let i = 0; i < startIndices.length; i++) {
            const start = startIndices[i];
            const end = i + 1 < startIndices.length ? startIndices[i + 1] : lines.length;
            const parsed = this.parseItemBlock(
                lines.slice(start, end),
                pageNumber,
                startItemNo + i,
            );
            if (parsed) items.push(parsed);
        }
        return items;
    }

    private parseItemBlock(
        blockLines: string[],
        pageNumber: number,
        fallbackItemNo: number,
    ): CustomsDetailItem | null {
        const blockText = blockLines.join('\n');

        // บรรทัดบน (Upper financial row)
        const upperLine = blockLines[0];
        const hsMatch = upperLine.match(/\b(\d{8})\s+([A-Z]{3})\s+([\d,]+\.\d{2})/);
        if (!hsMatch) return null;

        const upperDecimals = this.extractDecimals(upperLine);
        const vatBase = upperDecimals.at(-1) ?? 0;
        const exciseTax = upperDecimals.at(-2) ?? 0;

        // บรรทัดล่าง (Lower financial row)
        const lowerLineIdx = blockLines.findIndex((l) => /\d{3}\s*\/\s*[A-Z0-9]{2,4}/.test(l));
        const lowerLine = lowerLineIdx >= 0 ? blockLines[lowerLineIdx] : '';

        const rateSearchText =
            (lowerLineIdx > 0 ? blockLines[lowerLineIdx - 1] + ' ' : '') + lowerLine;
        const dutyRate = rateSearchText.match(/(\d+(?:\.\d+)?%)/)?.[1] ?? null;

        const lowerDecimals = this.extractDecimals(lowerLine);
        const thbValue = lowerDecimals[0] ?? this.toNumber(hsMatch[3]);
        const vatAmount = lowerDecimals.at(-1) ?? 0;
        const interiorTax = lowerDecimals.at(-2) ?? 0;
        const dutyPaid = lowerDecimals.length >= 5 ? lowerDecimals[1] : 0;

        // ลำดับรายการ
        const itemNoFromLower = lowerLine.match(/^(\d{1,3})\s+\d{3}\s*\//)?.[1];
        const standaloneItemNo = blockLines.find((l) => /^\d{1,3}$/.test(l));
        const itemNo = Number(itemNoFromLower ?? standaloneItemNo ?? fallbackItemNo);

        // น้ำหนักสุทธิ และ ปริมาณ
        const weightQtyMatch = blockText.match(
            /\b\d{3}\s+([\d,]+\.\d+)\s+([A-Z0-9]{2,4})\s+([\d,]+\.\d+)\s+([A-Z0-9]{2,4})\b/,
        );

        // Permit, Brand, Origin Country
        const permitNo = blockText.match(/(นร\d+[A-Z]\d+)/)?.[1] ?? null;
        const brandOriginMatch = blockText.match(/BRAND\s*["']?([^"'\n]+?)["']?\s+([A-Z]{2})\b/i);
        const brand = brandOriginMatch?.[1]?.trim() ?? null;
        const originCountry = brandOriginMatch?.[2]?.toUpperCase() ?? null;

        // Invoice Reference & BOI
        const invRefMatch = blockText.match(
            /(\d+)[่้]?\s*\/\s*(?:Inv|InV|โnv|โทV|โv|IV|โnข?)\.?\s*([A-Z0-9-]+)/i,
        );
        const boiMatch = blockText.match(
            /(?:BOI|B0I|B0|BO|80I)\s*[:;.]?\s*(\d{2}-\d{4}-\d-\d{2}-\d-\d)/i,
        );

        // แยก description_en, part_no, description_th ออกจากบรรทัดรายละเอียด
        const descLines = blockLines.slice(Math.max(lowerLineIdx + 1, 2));
        const { description_en, part_no, description_th } = this.parseDescriptions(descLines);

        return {
            item_no: itemNo,
            page: pageNumber,
            hs_code: hsMatch[1],
            currency: hsMatch[2],
            foreign_value: this.toNumber(hsMatch[3]),
            thb_value: thbValue,
            duty_rate: dutyRate,
            duty_paid: dutyPaid,
            excise_tax: exciseTax,
            interior_tax: interiorTax,
            vat_base: vatBase,
            vat_amount: vatAmount,
            net_weight: weightQtyMatch ? this.toNumber(weightQtyMatch[1]) : null,
            net_weight_unit: weightQtyMatch?.[2] ?? null,
            quantity: weightQtyMatch ? this.toNumber(weightQtyMatch[3]) : null,
            quantity_unit: weightQtyMatch?.[4] ?? null,
            permit_no: permitNo,
            brand,
            origin_country: originCountry,
            description_en,
            part_no,
            description_th,
            invoice_item_no: invRefMatch ? Number(invRefMatch[1]) : null,
            invoice_no: invRefMatch?.[2] ?? null,
            is_boi: Boolean(boiMatch),
            boi_no: boiMatch?.[1] ?? null,
        };
    }

    /**
     * แยกชื่อสินค้าอังกฤษ (description_en), รหัสสินค้า (part_no) และชื่อสินค้าไทย (description_th)
     */
    private parseDescriptions(lines: string[]): {
        description_en: string | null;
        part_no: string | null;
        description_th: string | null;
    } {
        let descriptionEn: string | null = null;
        let partNo: string | null = null;
        let descriptionTh: string | null = null;

        for (const rawLine of lines) {
            // ข้ามบรรทัดที่เป็นเลขลำดับเดี่ยวๆ, บรรทัด Invoice/BOI, หรือหมายเหตุค่านายหน้า
            if (/^\d{1,3}$/.test(rawLine)) continue;
            if (/(?:Inv|InV|โnv|โทV|โv|IV|BOI|B0I|B0:|แล้วแต่เอกสาร)/i.test(rawLine)) continue;

            // ล้างคำหัวตาราง, Permit, BRAND, น้ำหนัก/ปริมาณ และคำว่า คานายหนา ออกก่อน
            const cleaned = rawLine
                .replace(/รหัสสิทธิพิเศษ|น้าหนักสุทธิ|น้ำหนักสุทธิ|ปร[ิ]มาณ|ชนิดของ|คานายหนา/g, '')
                .replace(/(?:นร)?\d*[A-Z]\d+\s*ล[่ว]*[.:]?\s*[\d/]+;?/g, '')
                .replace(/BRAND\s*["']?[^"'\n]+["']?\s*[A-Z]{2}\b/gi, '')
                .replace(
                    /\b\d{3}\s+[\d,]+\.\d+\s+[A-Z0-9]{2,4}\s+[\d,]+\.\d+\s+[A-Z0-9]{2,4}\b/g,
                    '',
                )
                .trim();

            if (!cleaned) continue;

            // 1) ถ้ามีอักษรไทย -> เป็น description_th
            if (/[ก-๙]/.test(cleaned)) {
                descriptionTh = descriptionTh ? `${descriptionTh} ${cleaned}` : cleaned;
                continue;
            }

            // 2) ถ้าเป็นรหัส Model/Part No. (ไม่มีเว้นวรรค มีตัวเลขผสม เช่น YA116A430G01L01, LHB-053A)
            if (!partNo && /^[A-Z0-9][A-Z0-9\-().]{3,}$/i.test(cleaned) && /\d/.test(cleaned)) {
                partNo = cleaned;
                continue;
            }

            // 3) ที่เหลือที่เป็นภาษาอังกฤษ -> เป็น description_en
            if (!descriptionEn && /[A-Z]{2,}/i.test(cleaned)) {
                descriptionEn = cleaned;
            }
        }

        return {
            description_en: descriptionEn,
            part_no: partNo,
            description_th: descriptionTh,
        };
    }

    // ================= Helper Methods =================

    private extractTaxPair(text: string, labelRegex: RegExp): TaxSummaryPair {
        const match = text.match(
            new RegExp(
                `${labelRegex.source}[^\\d\\n]{0,20}([\\d,]+\\.\\d{2})(?:\\s+([\\d,]+\\.\\d{2}))?`,
            ),
        );
        return {
            tax_amount: match?.[1] ? this.toNumber(match[1]) : 0,
            guarantee_amount: match?.[2] ? this.toNumber(match[2]) : 0,
        };
    }

    private extractDecimals(line: string): number[] {
        const cleaned = line.replace(/[่้๊๋]/g, '');
        const matches = cleaned.match(/\b\d{1,3}(?:,\d{3})*\.\d{1,2}\b/g) ?? [];
        return matches.map((m) => this.toNumber(m));
    }

    private toNumber(val: string): number {
        const num = Number(val.replace(/,/g, '').trim());
        return Number.isNaN(num) ? 0 : num;
    }

    private round2(val: number): number {
        return Math.round((val + Number.EPSILON) * 100) / 100;
    }

    private thaiDateToIso(dateStr: string): string | null {
        const parts = dateStr.split('/');
        if (parts.length !== 3) return null;
        const [dd, mm, yyyy] = parts;
        const yearNum = Number(yyyy);
        const ceYear = yearNum > 2400 ? yearNum - 543 : yearNum;
        return `${ceYear}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
    }
}
