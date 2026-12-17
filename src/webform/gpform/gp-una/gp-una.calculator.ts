import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_TRANSACTION } from 'src/common/Entities/gpreport/table/UNIFORM_TRANSACTION.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import {
    GpUnaCalculationResult,
    GpUnaGroupSheetData,
    GpUnaGroupValueRow,
    GpUnaPeriod,
    GpUnaProductSheetRow,
    GpUnaSaleRow,
    GpUnaSummaryRow,
} from './gp-una.types';

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

const VAT_RATE = 0.07;
const NEW_EMP_LEGAL_LIMIT = 2;
const FORM_NO_PATTERN = /([A-Z0-9-]+?)(\d{2})-(\d{4,6})/i;

export function round2(val: number): number {
    return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

export function resolveReportPeriod(
    year?: number,
    month?: number,
    referenceDate: Date = new Date(),
): GpUnaPeriod & { startDate: Date; endDate: Date } {
    let targetYear = year;
    let targetMonth = month;

    if (!targetYear || !targetMonth) {
        const prev = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
        targetYear = targetYear ?? prev.getFullYear();
        targetMonth = targetMonth ?? prev.getMonth() + 1;
    }

    const startDate = new Date(targetYear, targetMonth - 1, 1, 0, 0, 0, 0);
    const lastDay = new Date(targetYear, targetMonth, 0).getDate();
    const endDate = new Date(targetYear, targetMonth - 1, lastDay, 23, 59, 59, 999);

    const pad = (n: number) => String(n).padStart(2, '0');
    const periodStart = `${targetYear}-${pad(targetMonth)}-01`;
    const periodEnd = `${targetYear}-${pad(targetMonth)}-${pad(lastDay)}`;
    const monthName = MONTH_NAMES[targetMonth - 1] ?? String(targetMonth);
    const title = `Stock Uniform As of ${monthName} 1-${lastDay}, ${targetYear}`;

    return {
        year: targetYear,
        month: targetMonth,
        periodStart,
        periodEnd,
        title,
        startDate,
        endDate,
    };
}

export function parseTransactionDate(raw: string | Date | null | undefined): Date | null {
    if (!raw) return null;
    if (raw instanceof Date) {
        return Number.isNaN(raw.getTime()) ? null : raw;
    }
    const str = String(raw).trim();
    if (!str) return null;

    // Handle DD/MM/YYYY or DD-MM-YYYY
    const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (dmy) {
        const [, dd, mm, yyyy, hh = '0', mi = '0', ss = '0'] = dmy;
        const d = new Date(
            Number(yyyy),
            Number(mm) - 1,
            Number(dd),
            Number(hh),
            Number(mi),
            Number(ss),
        );
        return Number.isNaN(d.getTime()) ? null : d;
    }

    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

interface MatchedFormInfo {
    requestType: string;
    empRequest: string;
    formNo: string;
}

function buildGpUnfFormMap(forms: GPUNF_FORM[]) {
    const fullMap = new Map<string, MatchedFormInfo>();
    const shortMap = new Map<string, MatchedFormInfo>();

    for (const f of forms) {
        const requestType = String(f.REQUEST_TYPE ?? '').trim();
        const empRequest = String(f.EMP_REQUEST ?? f.form?.VREQNO ?? '').trim();
        const vaname = String(f.form?.formmst?.VANAME ?? 'GP-UNF')
            .trim()
            .toUpperCase();
        const yearShort = String(f.CYEAR2 ?? '').slice(-2);
        const runNo = String(f.NRUNNO ?? '').padStart(6, '0');
        if (!yearShort || !runNo) continue;

        const formNo = `${vaname}${yearShort}-${runNo}`;
        const info: MatchedFormInfo = { requestType, empRequest, formNo };
        fullMap.set(formNo, info);
        shortMap.set(`${yearShort}-${runNo}`, info);
    }

    return { fullMap, shortMap };
}

function matchTransactionToForm(
    detail: string,
    maps: ReturnType<typeof buildGpUnfFormMap>,
): MatchedFormInfo | null {
    const match = detail.match(FORM_NO_PATTERN);
    if (!match) return null;
    const prefix = match[1].toUpperCase();
    const yearShort = match[2];
    const runNo = match[3].padStart(6, '0');
    const fullKey = `${prefix}${yearShort}-${runNo}`;
    const shortKey = `${yearShort}-${runNo}`;
    return (
        maps.fullMap.get(fullKey) ??
        (prefix.includes('UNF') ? (maps.shortMap.get(shortKey) ?? null) : null)
    );
}

function normalizeGroupName(category?: UNIFORM['category'] | null): string {
    const groupName = String(category?.group?.GROUP_NAME ?? '').trim();
    if (groupName) return groupName;
    const groupNameEn = String(category?.group?.GROUP_NAME_EN ?? '').trim();
    if (groupNameEn) return groupNameEn;
    const fallbackCode = String(category?.CATGROUP ?? '').trim();
    return fallbackCode || 'อื่นๆ';
}

function emptyGroupRecord(groups: string[]): Record<string, number> {
    const rec: Record<string, number> = {};
    for (const g of groups) {
        rec[g] = 0;
    }
    return rec;
}

function sumValues(values: Record<string, number>, precision2 = false): number {
    const total = Object.values(values).reduce((acc, v) => acc + Number(v || 0), 0);
    return precision2 ? round2(total) : total;
}

export function calculateGpUnaReport(params: {
    period: GpUnaPeriod & { startDate: Date; endDate: Date };
    products: UNIFORM[];
    transactions: UNIFORM_TRANSACTION[];
    gpUnfForms: GPUNF_FORM[];
}): GpUnaCalculationResult {
    const { period, products, transactions, gpUnfForms } = params;
    const formMaps = buildGpUnfFormMap(gpUnfForms);

    // 1. Filter to CATOWNER = '1' and order groups dynamically by earliest CATSEQ / CATID
    const ownerProducts = products.filter(
        (p) => String(p.category?.CATOWNER ?? '').trim() === '1',
    );

    const groupOrderMeta = new Map<
        string,
        { groupSeq: number; minSeq: number; minCatId: number }
    >();
    const sortedProducts = [...ownerProducts].sort((a, b) => {
        const gSeqA = Number(a.category?.group?.GROUP_SEQ ?? 999999);
        const gSeqB = Number(b.category?.group?.GROUP_SEQ ?? 999999);
        if (gSeqA !== gSeqB) return gSeqA - gSeqB;
        const seqA = Number(a.category?.CATSEQ ?? 999999);
        const seqB = Number(b.category?.CATSEQ ?? 999999);
        if (seqA !== seqB) return seqA - seqB;
        const catA = Number(a.PROD_CATEGORY ?? 0);
        const catB = Number(b.PROD_CATEGORY ?? 0);
        if (catA !== catB) return catA - catB;
        return Number(a.PROD_ID ?? 0) - Number(b.PROD_ID ?? 0);
    });

    for (const prod of sortedProducts) {
        const group = normalizeGroupName(prod.category);
        const groupSeq = Number(prod.category?.group?.GROUP_SEQ ?? 999999);
        const seq = Number(prod.category?.CATSEQ ?? 999999);
        const catId = Number(prod.PROD_CATEGORY ?? 999999);
        const current = groupOrderMeta.get(group);
        if (!current) {
            groupOrderMeta.set(group, { groupSeq, minSeq: seq, minCatId: catId });
        } else {
            current.groupSeq = Math.min(current.groupSeq, groupSeq);
            current.minSeq = Math.min(current.minSeq, seq);
            current.minCatId = Math.min(current.minCatId, catId);
        }
    }

    const groups = [...groupOrderMeta.entries()]
        .sort((a, b) => {
            if (a[1].groupSeq !== b[1].groupSeq) return a[1].groupSeq - b[1].groupSeq;
            if (a[1].minSeq !== b[1].minSeq) return a[1].minSeq - b[1].minSeq;
            if (a[1].minCatId !== b[1].minCatId) return a[1].minCatId - b[1].minCatId;
            return a[0].localeCompare(b[0]);
        })
        .map(([name]) => name);

    // 2. Partition transactions by product: before periodStart (for opening) vs within period
    const txWithMeta = transactions
        .map((tx) => ({
            tx,
            prodId: Number(tx.TRS_PRODUCT ?? 0),
            trsId: Number(tx.TRS_ID ?? 0),
            date: parseTransactionDate(tx.TRS_DATE),
        }))
        .filter((item) => item.prodId > 0 && item.date !== null)
        .sort((a, b) => {
            const tDiff = a.date!.getTime() - b.date!.getTime();
            if (tDiff !== 0) return tDiff;
            return a.trsId - b.trsId;
        });

    const lastBeforePeriodByProd = new Map<number, UNIFORM_TRANSACTION>();
    const firstFromPeriodByProd = new Map<number, UNIFORM_TRANSACTION>();
    const periodTxByProd = new Map<number, UNIFORM_TRANSACTION[]>();

    for (const item of txWithMeta) {
        const ts = item.date!.getTime();
        if (ts < period.startDate.getTime()) {
            lastBeforePeriodByProd.set(item.prodId, item.tx);
        } else {
            if (!firstFromPeriodByProd.has(item.prodId)) {
                firstFromPeriodByProd.set(item.prodId, item.tx);
            }
            if (ts <= period.endDate.getTime()) {
                const list = periodTxByProd.get(item.prodId) ?? [];
                list.push(item.tx);
                periodTxByProd.set(item.prodId, list);
            }
        }
    }

    // Track people counts across the report
    const newEmpPeople = new Set<string>();
    const buy100People = new Set<string>();
    const oldEmpFreePeople = new Set<string>();

    // Track cumulative new-employee pieces per (employee, categoryId) to split 2 legal sets vs excess
    const newEmpCatUsed = new Map<string, number>();

    // 3. Build per-product sheet rows grouped by CATGROUP
    const rowsByGroup = new Map<string, GpUnaProductSheetRow[]>();
    for (const g of groups) {
        rowsByGroup.set(g, []);
    }

    for (const prod of sortedProducts) {
        const prodId = Number(prod.PROD_ID);
        const catId = Number(prod.PROD_CATEGORY ?? 0);
        const catName = String(prod.category?.CATNAME ?? prod.category?.CATDESC ?? `Category #${catId}`).trim();
        const size = String(prod.PROD_SIZES ?? '').trim();
        const group = normalizeGroupName(prod.category);
        const unitPrice = round2(Number(prod.PROD_PRICE ?? 0));

        // Opening Qty from latest REMAINLOG before periodStart
        let openingQty = 0;
        const lastBefore = lastBeforePeriodByProd.get(prodId);
        if (lastBefore) {
            openingQty = Number(lastBefore.REMAINLOG ?? 0);
        } else {
            const firstFrom = firstFromPeriodByProd.get(prodId);
            if (firstFrom && firstFrom.REMAINLOG !== null && firstFrom.REMAINLOG !== undefined) {
                const remainLog = Number(firstFrom.REMAINLOG);
                const qty = Number(firstFrom.TRS_QTY ?? 0);
                openingQty =
                    String(firstFrom.TRS_TYPE).trim() === '1' ? remainLog - qty : remainLog + qty;
            } else {
                openingQty = Number(prod.PROD_REMAIN ?? 0);
            }
        }

        let receiveQty = 0;
        let changeInQty = 0;
        let changeOutQty = 0;
        let issueQty = 0;

        let newEmpQty = 0;
        let newEmpLegalQty = 0;
        let newEmpNonLegalQty = 0;
        let oldEmpFreeQty = 0;
        let buy100Qty = 0;
        // TODO(phase-2): Buy 50% & Annual uniform distribution will be integrated in Phase 2
        const buy50Qty = 0;
        const annualTotalQty = 0;
        const annualLegalQty = 0;
        const annualExcessQty = 0;

        const periodTxs = periodTxByProd.get(prodId) ?? [];
        for (const tx of periodTxs) {
            const trsType = String(tx.TRS_TYPE ?? '').trim();
            const qty = Number(tx.TRS_QTY ?? 0);
            if (qty <= 0) continue;

            const detail = String(tx.TRS_DETAIL ?? '').trim();
            const matchedForm = matchTransactionToForm(detail, formMaps);
            const reqType = matchedForm?.requestType ?? '';
            const empKey =
                matchedForm?.empRequest ||
                matchedForm?.formNo ||
                String(tx.TRS_USER ?? '').trim() ||
                `TX-${tx.TRS_ID}`;

            const isChangeReturn =
                reqType === '3' || detail.includes('คืนชุดเดิม') || /changing/i.test(detail);

            if (trsType === '1') {
                if (isChangeReturn) {
                    changeInQty += qty;
                } else {
                    receiveQty += qty;
                }
            } else if (trsType === '2') {
                if (reqType === '3') {
                    changeOutQty += qty;
                } else {
                    issueQty += qty;
                    if (reqType === '6') {
                        newEmpQty += qty;
                        newEmpPeople.add(empKey);

                        const quotaKey = `${empKey}::${catId}`;
                        const alreadyUsed = newEmpCatUsed.get(quotaKey) ?? 0;
                        const remainingLegal = Math.max(0, NEW_EMP_LEGAL_LIMIT - alreadyUsed);
                        const legalPart = Math.min(qty, remainingLegal);
                        const nonLegalPart = qty - legalPart;

                        newEmpCatUsed.set(quotaKey, alreadyUsed + qty);
                        newEmpLegalQty += legalPart;
                        newEmpNonLegalQty += nonLegalPart;
                    } else if (reqType === '4') {
                        buy100Qty += qty;
                        buy100People.add(empKey);
                    } else {
                        // REQUEST_TYPE = 1 (Transfer), 2 (Maternity), or other free issue
                        oldEmpFreeQty += qty;
                        oldEmpFreePeople.add(empKey);
                    }
                }
            }
        }

        const closingQty = openingQty + receiveQty + changeInQty - changeOutQty - issueQty;

        const row: GpUnaProductSheetRow = {
            prodId,
            catId,
            catName,
            size,
            openingQty,
            openingCost: unitPrice,
            openingAmt: round2(openingQty * unitPrice),
            receiveQty,
            receiveCost: receiveQty > 0 ? unitPrice : 0,
            receiveAmt: round2(receiveQty * unitPrice),
            changeInQty,
            changeInAmt: round2(changeInQty * unitPrice),
            changeOutQty,
            changeOutAmt: round2(changeOutQty * unitPrice),
            issueQty,
            issueCost: issueQty > 0 ? unitPrice : 0,
            issueAmt: round2(issueQty * unitPrice),
            closingQty,
            closingCost: closingQty !== 0 ? unitPrice : 0,
            closingAmt: round2(closingQty * unitPrice),
            newEmpQty,
            newEmpAmt: round2(newEmpQty * unitPrice),
            newEmpLegalQty,
            newEmpLegalAmt: round2(newEmpLegalQty * unitPrice),
            newEmpNonLegalQty,
            newEmpNonLegalAmt: round2(newEmpNonLegalQty * unitPrice),
            oldEmpFreeQty,
            oldEmpFreeAmt: round2(oldEmpFreeQty * unitPrice),
            buy100Qty,
            buy100Amt: round2(buy100Qty * unitPrice),
            buy50Qty,
            buy50Amt: 0,
            annualTotalQty,
            annualTotalAmt: 0,
            annualLegalQty,
            annualLegalAmt: 0,
            annualExcessQty,
            annualExcessAmt: 0,
        };

        rowsByGroup.get(group)!.push(row);
    }

    // 4. Aggregate per-group sheets
    const sheets: GpUnaGroupSheetData[] = groups.map((group) => {
        const rows = rowsByGroup.get(group) ?? [];
        const totals = rows.reduce(
            (acc, r) => {
                acc.openingQty += r.openingQty;
                acc.openingAmt = round2(acc.openingAmt + r.openingAmt);
                acc.receiveQty += r.receiveQty;
                acc.receiveAmt = round2(acc.receiveAmt + r.receiveAmt);
                acc.changeInQty += r.changeInQty;
                acc.changeInAmt = round2(acc.changeInAmt + r.changeInAmt);
                acc.changeOutQty += r.changeOutQty;
                acc.changeOutAmt = round2(acc.changeOutAmt + r.changeOutAmt);
                acc.issueQty += r.issueQty;
                acc.issueAmt = round2(acc.issueAmt + r.issueAmt);
                acc.closingQty += r.closingQty;
                acc.closingAmt = round2(acc.closingAmt + r.closingAmt);
                acc.newEmpQty += r.newEmpQty;
                acc.newEmpAmt = round2(acc.newEmpAmt + r.newEmpAmt);
                acc.newEmpLegalQty += r.newEmpLegalQty;
                acc.newEmpLegalAmt = round2(acc.newEmpLegalAmt + r.newEmpLegalAmt);
                acc.newEmpNonLegalQty += r.newEmpNonLegalQty;
                acc.newEmpNonLegalAmt = round2(acc.newEmpNonLegalAmt + r.newEmpNonLegalAmt);
                acc.oldEmpFreeQty += r.oldEmpFreeQty;
                acc.oldEmpFreeAmt = round2(acc.oldEmpFreeAmt + r.oldEmpFreeAmt);
                acc.buy100Qty += r.buy100Qty;
                acc.buy100Amt = round2(acc.buy100Amt + r.buy100Amt);
                acc.buy50Qty += r.buy50Qty;
                acc.buy50Amt = round2(acc.buy50Amt + r.buy50Amt);
                acc.annualTotalQty += r.annualTotalQty;
                acc.annualTotalAmt = round2(acc.annualTotalAmt + r.annualTotalAmt);
                acc.annualLegalQty += r.annualLegalQty;
                acc.annualLegalAmt = round2(acc.annualLegalAmt + r.annualLegalAmt);
                acc.annualExcessQty += r.annualExcessQty;
                acc.annualExcessAmt = round2(acc.annualExcessAmt + r.annualExcessAmt);
                return acc;
            },
            {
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
        );

        return {
            group,
            rows,
            totals,
            vatBuy100: round2(totals.buy100Amt * VAT_RATE),
            vatBuy50: round2((totals.buy50Amt / 2) * VAT_RATE),
        };
    });

    const sheetByGroup = new Map(sheets.map((s) => [s.group, s]));

    const buildGroupRecord = (
        getter: (sheet: GpUnaGroupSheetData) => number,
        precision2 = false,
    ): Record<string, number> => {
        const rec = emptyGroupRecord(groups);
        for (const g of groups) {
            const s = sheetByGroup.get(g);
            rec[g] = s ? (precision2 ? round2(getter(s)) : getter(s)) : 0;
        }
        return rec;
    };

    // 5. Section 1: จำนวนทั้งหมด (จำนวนชิ้น)
    const s1NewEmp = buildGroupRecord((s) => s.totals.newEmpQty);
    const s1NewEmpLegal = buildGroupRecord((s) => s.totals.newEmpLegalQty);
    const s1NewEmpNonLegal = buildGroupRecord((s) => s.totals.newEmpNonLegalQty);
    const s1Buy50 = buildGroupRecord((s) => s.totals.buy50Qty);
    const s1Buy100 = buildGroupRecord((s) => s.totals.buy100Qty);
    const s1OldFree = buildGroupRecord((s) => s.totals.oldEmpFreeQty);
    const s1AnnualLegal = buildGroupRecord((s) => s.totals.annualLegalQty);
    const s1AnnualExcess = buildGroupRecord((s) => s.totals.annualExcessQty);
    const s1OldGroupTotal = buildGroupRecord(
        (s) => s.totals.oldEmpFreeQty + s.totals.annualLegalQty + s.totals.annualExcessQty,
    );
    const s1GrandTotal = buildGroupRecord(
        (s) =>
            s.totals.newEmpQty +
            s.totals.buy50Qty +
            s.totals.buy100Qty +
            s.totals.oldEmpFreeQty +
            s.totals.annualLegalQty +
            s.totals.annualExcessQty,
    );

    const section1: GpUnaGroupValueRow[] = [
        {
            code: '1.1',
            label: 'เข้าใหม่',
            peopleCount: newEmpPeople.size,
            isSubtotal: true,
            values: s1NewEmp,
            total: sumValues(s1NewEmp),
        },
        {
            code: '',
            label: 'หักทางกฎหมายของพนักงานเข้าใหม่',
            note: '(คนละ 2 ชุด)',
            isSubItem: true,
            values: s1NewEmpLegal,
            total: sumValues(s1NewEmpLegal),
        },
        {
            code: '',
            label: 'เข้าใหม่-หักทางภาษีไม่ได้',
            note: '(คนละ 3 ชุด)',
            isSubItem: true,
            values: s1NewEmpNonLegal,
            total: sumValues(s1NewEmpNonLegal),
        },
        {
            code: '1.2',
            label: 'ซื้อ uniform พนักงานจ่าย 50%',
            peopleCount: 0,
            values: s1Buy50,
            total: sumValues(s1Buy50),
        },
        {
            code: '1.3',
            label: 'ซื้อ uniform พนักงานจ่าย 100%',
            peopleCount: buy100People.size,
            values: s1Buy100,
            total: sumValues(s1Buy100),
        },
        {
            code: '1.4',
            label: 'พนักงานเก่า (แจกฟรี) รวมชุดคลุมท้อง',
            peopleCount: oldEmpFreePeople.size,
            isSubtotal: true,
            values: s1OldGroupTotal,
            total: sumValues(s1OldGroupTotal),
        },
        {
            code: '',
            label: 'พนักงานเก่า (แจกฟรี) + ชุดคลุมท้อง',
            isSubItem: true,
            values: s1OldFree,
            total: sumValues(s1OldFree),
        },
        {
            code: '',
            label: 'แจกประจำปี (คนละ 2 ชุด)',
            peopleCount: 0,
            isSubItem: true,
            values: s1AnnualLegal,
            total: sumValues(s1AnnualLegal),
        },
        {
            code: '',
            label: 'แจกประจำปี (ส่วนเกินจาก 2 ชุด)',
            isSubItem: true,
            values: s1AnnualExcess,
            total: sumValues(s1AnnualExcess),
        },
        {
            code: '',
            label: 'รวม',
            isTotal: true,
            values: s1GrandTotal,
            total: sumValues(s1GrandTotal),
        },
    ];

    // 6. Section 2: จำนวนทั้งหมด (จำนวนเงิน)
    const s2NewEmp = buildGroupRecord((s) => s.totals.newEmpAmt, true);
    const s2NewEmpLegal = buildGroupRecord((s) => s.totals.newEmpLegalAmt, true);
    const s2NewEmpNonLegal = buildGroupRecord((s) => s.totals.newEmpNonLegalAmt, true);
    const s2Buy50 = buildGroupRecord((s) => s.totals.buy50Amt, true);
    const s2Buy100 = buildGroupRecord((s) => s.totals.buy100Amt, true);
    const s2OldFree = buildGroupRecord((s) => s.totals.oldEmpFreeAmt, true);
    const s2AnnualLegal = buildGroupRecord((s) => s.totals.annualLegalAmt, true);
    const s2AnnualExcess = buildGroupRecord((s) => s.totals.annualExcessAmt, true);
    const s2OldGroupTotal = buildGroupRecord(
        (s) => s.totals.oldEmpFreeAmt + s.totals.annualLegalAmt + s.totals.annualExcessAmt,
        true,
    );
    const s2GrandTotal = buildGroupRecord(
        (s) =>
            s.totals.newEmpAmt +
            s.totals.buy50Amt +
            s.totals.buy100Amt +
            s.totals.oldEmpFreeAmt +
            s.totals.annualLegalAmt +
            s.totals.annualExcessAmt,
        true,
    );

    const section2: GpUnaGroupValueRow[] = [
        {
            code: '2.1',
            label: 'เข้าใหม่',
            peopleCount: newEmpPeople.size,
            isSubtotal: true,
            values: s2NewEmp,
            total: sumValues(s2NewEmp, true),
        },
        {
            code: '',
            label: 'หักทางกฎหมายของพนักงานเข้าใหม่',
            note: '(คนละ 2 ชุด)',
            isSubItem: true,
            values: s2NewEmpLegal,
            total: sumValues(s2NewEmpLegal, true),
        },
        {
            code: '',
            label: 'เข้าใหม่-หักทางภาษีไม่ได้',
            note: '(คนละ 3 ชุด)',
            isSubItem: true,
            values: s2NewEmpNonLegal,
            total: sumValues(s2NewEmpNonLegal, true),
        },
        {
            code: '2.2',
            label: 'ซื้อ uniform พนักงานจ่าย 50%',
            peopleCount: 0,
            values: s2Buy50,
            total: sumValues(s2Buy50, true),
        },
        {
            code: '2.3',
            label: 'ซื้อ uniform พนักงานจ่าย 100%',
            peopleCount: buy100People.size,
            values: s2Buy100,
            total: sumValues(s2Buy100, true),
        },
        {
            code: '2.4',
            label: 'พนักงานเก่า (แจกฟรี) รวมชุดคลุมท้อง',
            peopleCount: oldEmpFreePeople.size,
            isSubtotal: true,
            values: s2OldGroupTotal,
            total: sumValues(s2OldGroupTotal, true),
        },
        {
            code: '',
            label: 'พนักงานเก่า (แจกฟรี) + ชุดคลุมท้อง',
            isSubItem: true,
            values: s2OldFree,
            total: sumValues(s2OldFree, true),
        },
        {
            code: '',
            label: 'แจกประจำปี (คนละ 2 ชุด)',
            peopleCount: 0,
            isSubItem: true,
            values: s2AnnualLegal,
            total: sumValues(s2AnnualLegal, true),
        },
        {
            code: '',
            label: 'แจกประจำปี (ส่วนเกินจาก 2 ชุด)',
            isSubItem: true,
            values: s2AnnualExcess,
            total: sumValues(s2AnnualExcess, true),
        },
        {
            code: '',
            label: 'รวม',
            isTotal: true,
            values: s2GrandTotal,
            total: sumValues(s2GrandTotal, true),
        },
    ];

    // 7. Section 3: รายการบวกกลับทางภาษี (จำนวนเงิน)
    const s3NewEmpNonLegal = { ...s2NewEmpNonLegal };
    const s3Buy50Half = buildGroupRecord((s) => s.totals.buy50Amt / 2, true);
    const s3OldFree = { ...s2OldFree };
    const s3AnnualExcess = { ...s2AnnualExcess };
    const s3GrandTotal = buildGroupRecord(
        (s) =>
            s.totals.newEmpNonLegalAmt +
            round2(s.totals.buy50Amt / 2) +
            s.totals.oldEmpFreeAmt +
            s.totals.annualExcessAmt,
        true,
    );

    const section3: GpUnaGroupValueRow[] = [
        {
            code: '3.1',
            label: 'เข้าใหม่-หักทางภาษีไม่ได้ (คนละ 3 ชุด)',
            values: s3NewEmpNonLegal,
            total: sumValues(s3NewEmpNonLegal, true),
        },
        {
            code: '3.2',
            label: 'ซื้อ uniform พนักงานจ่าย 50% (บริษัท 50%)',
            values: s3Buy50Half,
            total: sumValues(s3Buy50Half, true),
        },
        {
            code: '3.3',
            label: 'พนักงานเก่า (แจกฟรี) + ชุดคลุมท้อง',
            values: s3OldFree,
            total: sumValues(s3OldFree, true),
        },
        {
            code: '3.4',
            label: 'แจกประจำปี (ส่วนเกินจาก 2 ชุด)',
            values: s3AnnualExcess,
            total: sumValues(s3AnnualExcess, true),
        },
        {
            code: '',
            label: 'รวม',
            isTotal: true,
            values: s3GrandTotal,
            total: sumValues(s3GrandTotal, true),
        },
    ];

    // 8. Section 4: รายการขาย (จำนวนเงิน ก่อน VAT / VAT 7% / รวม)
    const makeSaleRow = (code: string, label: string, beforeVat: number): GpUnaSaleRow => {
        const bv = round2(beforeVat);
        const vat = round2(bv * VAT_RATE);
        return {
            code,
            label,
            beforeVat: bv,
            vat,
            total: round2(bv + vat),
        };
    };

    const row41 = makeSaleRow('4.1', 'เข้าใหม่-หักทางภาษีไม่ได้ (คนละ 3 ชุด)', section3[0].total);
    const row42 = makeSaleRow('4.2', 'ซื้อ uniform พนักงานจ่าย 50% (บริษัท 50%)', section3[1].total);
    const row43 = makeSaleRow('4.3', 'ซื้อ uniform พนักงานจ่าย 100%', sumValues(s2Buy100, true));
    const row4243: GpUnaSaleRow = {
        code: '',
        label: 'ยอดรวม รายการซื้อ (4.2 + 4.3)',
        isSubtotal: true,
        beforeVat: round2(row42.beforeVat + row43.beforeVat),
        vat: round2(row42.vat + row43.vat),
        total: round2(row42.total + row43.total),
    };
    const row44 = makeSaleRow('4.4', 'พนักงานเก่า (แจกฟรี) + ชุดคลุมท้อง', section3[2].total);
    const row45 = makeSaleRow('4.5', 'แจกประจำปี (ส่วนเกินจาก 2 ชุด)', section3[3].total);
    const row4Total: GpUnaSaleRow = {
        code: '',
        label: 'รวม',
        isTotal: true,
        beforeVat: round2(
            row41.beforeVat + row42.beforeVat + row43.beforeVat + row44.beforeVat + row45.beforeVat,
        ),
        vat: round2(row41.vat + row42.vat + row43.vat + row44.vat + row45.vat),
        total: round2(row41.total + row42.total + row43.total + row44.total + row45.total),
    };

    const section4: GpUnaSaleRow[] = [row41, row42, row43, row4243, row44, row45, row4Total];

    // 9. Section 5: สรุป (dynamic per CATGROUP + รวม)
    const section5Items: GpUnaSummaryRow[] = sheets.map((s, idx) => {
        const openingAmt = round2(s.totals.openingAmt);
        const receiveAmt = round2(s.totals.receiveAmt);
        const changeDiffAmt = round2(s.totals.changeInAmt - s.totals.changeOutAmt);
        const issueAmt = round2(s.totals.issueAmt);
        const closingAmt = round2(openingAmt + receiveAmt + changeDiffAmt - issueAmt);
        return {
            code: `5.${idx + 1}`,
            group: s.group,
            openingAmt,
            receiveAmt,
            changeDiffAmt,
            issueAmt,
            closingAmt,
        };
    });

    const section5Total: GpUnaSummaryRow = section5Items.reduce(
        (acc, r) => {
            acc.openingAmt = round2(acc.openingAmt + r.openingAmt);
            acc.receiveAmt = round2(acc.receiveAmt + r.receiveAmt);
            acc.changeDiffAmt = round2(acc.changeDiffAmt + r.changeDiffAmt);
            acc.issueAmt = round2(acc.issueAmt + r.issueAmt);
            acc.closingAmt = round2(acc.closingAmt + r.closingAmt);
            return acc;
        },
        {
            code: '',
            group: 'รวม',
            isTotal: true,
            openingAmt: 0,
            receiveAmt: 0,
            changeDiffAmt: 0,
            issueAmt: 0,
            closingAmt: 0,
        },
    );

    const section5: GpUnaSummaryRow[] = [...section5Items, section5Total];

    return {
        report: {
            period: {
                year: period.year,
                month: period.month,
                periodStart: period.periodStart,
                periodEnd: period.periodEnd,
                title: period.title,
            },
            generatedAt: new Date().toISOString(),
            groups,
            section1,
            section2,
            section3,
            section4,
            section5,
        },
        sheets,
    };
}
