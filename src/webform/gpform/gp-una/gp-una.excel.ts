import * as ExcelJS from 'exceljs';
import { GpUnaGroupSheetData, GpUnaPeriod } from './gp-una.types';

const QTY_FORMAT = '#,##0;-#,##0;"-"';
const AMT_FORMAT = '#,##0.00;-#,##0.00;"-"';

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
    const cleaned = raw.replace(/[\\/*?:[\]]/g, '').trim() || 'Sheet';
    let candidate = cleaned.slice(0, 31);
    let suffix = 1;
    while (usedNames.has(candidate)) {
        const tag = ` (${suffix++})`;
        candidate = `${cleaned.slice(0, 31 - tag.length)}${tag}`;
    }
    usedNames.add(candidate);
    return candidate;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

export async function buildGpUnaExcelBuffer(
    period: GpUnaPeriod,
    sheets: GpUnaGroupSheetData[],
): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'AMEC GP-UNA System';
    workbook.created = new Date();

    const usedNames = new Set<string>();

    const targetSheets: GpUnaGroupSheetData[] =
        sheets.length > 0
            ? sheets
            : [
                  {
                      group: 'Summary',
                      rows: [],
                      totals: {
                          openingQty: 0,
                          openingAmt: 0,
                          receiveQty: 0,
                          receiveAmt: 0,
                          changeInQty: 0,
                          changeInAmt: 0,
                          changeOutQty: 0,
                          changeOutAmt: 0,
                          issueQty: 0,
                          issueAmt: 0,
                          closingQty: 0,
                          closingAmt: 0,
                          newEmpQty: 0,
                          newEmpAmt: 0,
                          newEmpLegalQty: 0,
                          newEmpLegalAmt: 0,
                          newEmpNonLegalQty: 0,
                          newEmpNonLegalAmt: 0,
                          oldEmpFreeQty: 0,
                          oldEmpFreeAmt: 0,
                          buy100Qty: 0,
                          buy100Amt: 0,
                          buy50Qty: 0,
                          buy50Amt: 0,
                          annualTotalQty: 0,
                          annualTotalAmt: 0,
                          annualLegalQty: 0,
                          annualLegalAmt: 0,
                          annualExcessQty: 0,
                          annualExcessAmt: 0,
                      },
                      vatBuy100: 0,
                      vatBuy50: 0,
                  },
              ];

    for (const sheetData of targetSheets) {
        const sheetName = sanitizeSheetName(`สรุปยอด ${sheetData.group}`, usedNames);
        const ws = workbook.addWorksheet(sheetName, {
            views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
        });

        // Row 1-2: Title & Period
        ws.getCell('A1').value = `Checking ${sheetData.group} Uniform`;
        ws.getCell('A1').font = { bold: true, size: 13 };
        ws.getCell('A2').value = period.title;
        ws.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

        // Row 3: Group headers
        const headerGroups: Array<[string, string, string, string]> = [
            ['A3', 'B3', 'Item Details', 'FFE5E7EB'],
            ['C3', 'E3', 'ยอดยกมา', 'FFDBEAFE'],
            ['F3', 'H3', 'รับใหม่', 'FFFEF08A'],
            ['I3', 'J3', 'รับ - เปลี่ยน', 'FFE0E7FF'],
            ['K3', 'L3', 'จ่าย - เปลี่ยน', 'FFFCE7F3'],
            ['M3', 'O3', 'เบิก', 'FFFEF08A'],
            ['P3', 'R3', 'ยอดยกไป', 'FFDCFCE7'],
            ['S3', 'X3', 'พนักงานใหม่', 'FFFED7AA'],
            ['Y3', 'Z3', 'แจกฟรี / คลุมท้อง', 'FFBBF7D0'],
            ['AA3', 'AB3', 'ซื้อ 100%', 'FFE9D5FF'],
            ['AC3', 'AD3', 'ซื้อ 50%', 'FFE9D5FF'],
            ['AE3', 'AJ3', 'แจกประจำปี', 'FFBBF7D0'],
        ];

        for (const [start, end, title, argb] of headerGroups) {
            ws.mergeCells(`${start}:${end}`);
            const cell = ws.getCell(start);
            cell.value = title;
            cell.font = { bold: true, size: 10 };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
        }

        // Row 4: Sub-headers
        const subHeaders = [
            'Item',
            'Size',
            'Qty',
            'Cost',
            'Amt',
            'Qty',
            'Cost',
            'Amt',
            'Qty',
            'Amt',
            'Qty',
            'Amt',
            'Qty',
            'Cost',
            'Amt',
            'Qty',
            'Cost',
            'Amt',
            'รวม Qty',
            'รวม Amt',
            'หักได้ 2 ชุด Qty',
            'หักได้ 2 ชุด Amt',
            'หักไม่ได้ Qty',
            'หักไม่ได้ Amt',
            'Qty',
            'Amt',
            'Qty',
            'Amt',
            'Qty',
            'Amt',
            'รวม Qty',
            'รวม Amt',
            'หักได้ 2 ชุด Qty',
            'หักได้ 2 ชุด Amt',
            'เกิน 2 ชุด Qty',
            'เกิน 2 ชุด Amt',
        ];

        const row4 = ws.getRow(4);
        subHeaders.forEach((label, idx) => {
            const cell = row4.getCell(idx + 1);
            cell.value = label;
            cell.font = { bold: true, size: 9 };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
            cell.border = THIN_BORDER;
        });
        row4.height = 24;

        // Style row 3 borders
        for (let col = 1; col <= subHeaders.length; col++) {
            ws.getRow(3).getCell(col).border = THIN_BORDER;
        }
        ws.getRow(3).height = 22;

        // Data rows grouped by category with subtotals
        const qtyCols = new Set([3, 6, 9, 11, 13, 16, 19, 21, 23, 25, 27, 29, 31, 33, 35]);
        let currentRowIdx = 5;

        const byCategory = new Map<number, typeof sheetData.rows>();
        for (const r of sheetData.rows) {
            const list = byCategory.get(r.catId) ?? [];
            list.push(r);
            byCategory.set(r.catId, list);
        }

        for (const [, catRows] of byCategory) {
            const catSub = {
                openingQty: 0,
                openingAmt: 0,
                receiveQty: 0,
                receiveAmt: 0,
                changeInQty: 0,
                changeInAmt: 0,
                changeOutQty: 0,
                changeOutAmt: 0,
                issueQty: 0,
                issueAmt: 0,
                closingQty: 0,
                closingAmt: 0,
                newEmpQty: 0,
                newEmpAmt: 0,
                newEmpLegalQty: 0,
                newEmpLegalAmt: 0,
                newEmpNonLegalQty: 0,
                newEmpNonLegalAmt: 0,
                oldEmpFreeQty: 0,
                oldEmpFreeAmt: 0,
                buy100Qty: 0,
                buy100Amt: 0,
                buy50Qty: 0,
                buy50Amt: 0,
                annualTotalQty: 0,
                annualTotalAmt: 0,
                annualLegalQty: 0,
                annualLegalAmt: 0,
                annualExcessQty: 0,
                annualExcessAmt: 0,
            };

            for (const r of catRows) {
                const values = [
                    r.catName,
                    r.size,
                    r.openingQty,
                    r.openingCost,
                    r.openingAmt,
                    r.receiveQty,
                    r.receiveCost,
                    r.receiveAmt,
                    r.changeInQty,
                    r.changeInAmt,
                    r.changeOutQty,
                    r.changeOutAmt,
                    r.issueQty,
                    r.issueCost,
                    r.issueAmt,
                    r.closingQty,
                    r.closingCost,
                    r.closingAmt,
                    r.newEmpQty,
                    r.newEmpAmt,
                    r.newEmpLegalQty,
                    r.newEmpLegalAmt,
                    r.newEmpNonLegalQty,
                    r.newEmpNonLegalAmt,
                    r.oldEmpFreeQty,
                    r.oldEmpFreeAmt,
                    r.buy100Qty,
                    r.buy100Amt,
                    r.buy50Qty,
                    r.buy50Amt,
                    r.annualTotalQty,
                    r.annualTotalAmt,
                    r.annualLegalQty,
                    r.annualLegalAmt,
                    r.annualExcessQty,
                    r.annualExcessAmt,
                ];
                const row = ws.getRow(currentRowIdx++);
                values.forEach((v, idx) => {
                    const col = idx + 1;
                    const cell = row.getCell(col);
                    cell.value = v;
                    cell.border = THIN_BORDER;
                    if (col > 2) {
                        cell.numFmt = qtyCols.has(col) ? QTY_FORMAT : AMT_FORMAT;
                        cell.alignment = { horizontal: 'right' };
                    }
                });

                catSub.openingQty += r.openingQty;
                catSub.openingAmt += r.openingAmt;
                catSub.receiveQty += r.receiveQty;
                catSub.receiveAmt += r.receiveAmt;
                catSub.changeInQty += r.changeInQty;
                catSub.changeInAmt += r.changeInAmt;
                catSub.changeOutQty += r.changeOutQty;
                catSub.changeOutAmt += r.changeOutAmt;
                catSub.issueQty += r.issueQty;
                catSub.issueAmt += r.issueAmt;
                catSub.closingQty += r.closingQty;
                catSub.closingAmt += r.closingAmt;
                catSub.newEmpQty += r.newEmpQty;
                catSub.newEmpAmt += r.newEmpAmt;
                catSub.newEmpLegalQty += r.newEmpLegalQty;
                catSub.newEmpLegalAmt += r.newEmpLegalAmt;
                catSub.newEmpNonLegalQty += r.newEmpNonLegalQty;
                catSub.newEmpNonLegalAmt += r.newEmpNonLegalAmt;
                catSub.oldEmpFreeQty += r.oldEmpFreeQty;
                catSub.oldEmpFreeAmt += r.oldEmpFreeAmt;
                catSub.buy100Qty += r.buy100Qty;
                catSub.buy100Amt += r.buy100Amt;
                catSub.buy50Qty += r.buy50Qty;
                catSub.buy50Amt += r.buy50Amt;
                catSub.annualTotalQty += r.annualTotalQty;
                catSub.annualTotalAmt += r.annualTotalAmt;
                catSub.annualLegalQty += r.annualLegalQty;
                catSub.annualLegalAmt += r.annualLegalAmt;
                catSub.annualExcessQty += r.annualExcessQty;
                catSub.annualExcessAmt += r.annualExcessAmt;
            }

            // Category subtotal row
            const subRowValues = [
                `รวม ${catRows[0].catName}`,
                '',
                catSub.openingQty,
                null,
                catSub.openingAmt,
                catSub.receiveQty,
                null,
                catSub.receiveAmt,
                catSub.changeInQty,
                catSub.changeInAmt,
                catSub.changeOutQty,
                catSub.changeOutAmt,
                catSub.issueQty,
                null,
                catSub.issueAmt,
                catSub.closingQty,
                null,
                catSub.closingAmt,
                catSub.newEmpQty,
                catSub.newEmpAmt,
                catSub.newEmpLegalQty,
                catSub.newEmpLegalAmt,
                catSub.newEmpNonLegalQty,
                catSub.newEmpNonLegalAmt,
                catSub.oldEmpFreeQty,
                catSub.oldEmpFreeAmt,
                catSub.buy100Qty,
                catSub.buy100Amt,
                catSub.buy50Qty,
                catSub.buy50Amt,
                catSub.annualTotalQty,
                catSub.annualTotalAmt,
                catSub.annualLegalQty,
                catSub.annualLegalAmt,
                catSub.annualExcessQty,
                catSub.annualExcessAmt,
            ];
            const subRow = ws.getRow(currentRowIdx++);
            subRowValues.forEach((v, idx) => {
                const col = idx + 1;
                const cell = subRow.getCell(col);
                cell.value = v;
                cell.font = { bold: true, size: 10 };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
                cell.border = THIN_BORDER;
                if (col > 2 && v !== null) {
                    cell.numFmt = qtyCols.has(col) ? QTY_FORMAT : AMT_FORMAT;
                    cell.alignment = { horizontal: 'right' };
                }
            });
        }

        // Grand Total row
        const t = sheetData.totals;
        const totalValues = [
            'Total',
            '',
            t.openingQty,
            null,
            t.openingAmt,
            t.receiveQty,
            null,
            t.receiveAmt,
            t.changeInQty,
            t.changeInAmt,
            t.changeOutQty,
            t.changeOutAmt,
            t.issueQty,
            null,
            t.issueAmt,
            t.closingQty,
            null,
            t.closingAmt,
            t.newEmpQty,
            t.newEmpAmt,
            t.newEmpLegalQty,
            t.newEmpLegalAmt,
            t.newEmpNonLegalQty,
            t.newEmpNonLegalAmt,
            t.oldEmpFreeQty,
            t.oldEmpFreeAmt,
            t.buy100Qty,
            t.buy100Amt,
            t.buy50Qty,
            t.buy50Amt,
            t.annualTotalQty,
            t.annualTotalAmt,
            t.annualLegalQty,
            t.annualLegalAmt,
            t.annualExcessQty,
            t.annualExcessAmt,
        ];
        const totalRow = ws.getRow(currentRowIdx++);
        totalValues.forEach((v, idx) => {
            const col = idx + 1;
            const cell = totalRow.getCell(col);
            cell.value = v;
            cell.font = { bold: true, size: 10 };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD7E4BD' } };
            cell.border = THIN_BORDER;
            if (col > 2 && v !== null) {
                cell.numFmt = qtyCols.has(col) ? QTY_FORMAT : AMT_FORMAT;
                cell.alignment = { horizontal: 'right' };
            }
        });

        // VAT 7% summary row
        const vatRow = ws.getRow(currentRowIdx + 1);
        vatRow.getCell(27).value = 'VAT 7%';
        vatRow.getCell(27).font = { bold: true };
        vatRow.getCell(28).value = sheetData.vatBuy100;
        vatRow.getCell(28).numFmt = AMT_FORMAT;
        vatRow.getCell(28).font = { bold: true };
        vatRow.getCell(30).value = sheetData.vatBuy50;
        vatRow.getCell(30).numFmt = AMT_FORMAT;
        vatRow.getCell(30).font = { bold: true };

        // Column widths
        ws.getColumn(1).width = 24;
        ws.getColumn(2).width = 10;
        for (let col = 3; col <= subHeaders.length; col++) {
            ws.getColumn(col).width = qtyCols.has(col) ? 10 : 13;
        }
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
}
