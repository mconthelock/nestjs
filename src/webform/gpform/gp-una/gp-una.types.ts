export interface GpUnaFormKey {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

export interface GpUnaPeriod {
    year: number;
    month: number; // 1-12
    periodStart: string; // YYYY-MM-DD
    periodEnd: string; // YYYY-MM-DD
    title: string; // e.g. "Stock Uniform As of May 1-31, 2026"
}

export interface GpUnaGroupValueRow {
    code: string;
    label: string;
    peopleCount?: number | null;
    note?: string;
    isSubtotal?: boolean;
    isTotal?: boolean;
    isSubItem?: boolean;
    values: Record<string, number>;
    total: number;
}

export interface GpUnaSaleRow {
    code: string;
    label: string;
    isSubtotal?: boolean;
    isTotal?: boolean;
    beforeVat: number;
    vat: number;
    total: number;
}

export interface GpUnaSummaryRow {
    code: string;
    group: string;
    isTotal?: boolean;
    openingAmt: number;
    receiveAmt: number;
    changeDiffAmt: number;
    issueAmt: number;
    closingAmt: number;
}

export interface GpUnaProductSheetRow {
    prodId: number;
    catId: number;
    catName: string;
    size: string;
    openingQty: number;
    openingCost: number;
    openingAmt: number;
    receiveQty: number;
    receiveCost: number;
    receiveAmt: number;
    changeInQty: number;
    changeInAmt: number;
    changeOutQty: number;
    changeOutAmt: number;
    issueQty: number;
    issueCost: number;
    issueAmt: number;
    closingQty: number;
    closingCost: number;
    closingAmt: number;
    newEmpQty: number;
    newEmpAmt: number;
    newEmpLegalQty: number;
    newEmpLegalAmt: number;
    newEmpNonLegalQty: number;
    newEmpNonLegalAmt: number;
    oldEmpFreeQty: number;
    oldEmpFreeAmt: number;
    buy100Qty: number;
    buy100Amt: number;
    buy50Qty: number;
    buy50Amt: number;
    annualTotalQty: number;
    annualTotalAmt: number;
    annualLegalQty: number;
    annualLegalAmt: number;
    annualExcessQty: number;
    annualExcessAmt: number;
}

export interface GpUnaGroupSheetData {
    group: string;
    rows: GpUnaProductSheetRow[];
    totals: Omit<GpUnaProductSheetRow, 'prodId' | 'catId' | 'catName' | 'size' | 'openingCost' | 'receiveCost' | 'issueCost' | 'closingCost'>;
    vatBuy100: number;
    vatBuy50: number;
}

export interface GpUnaReportData {
    period: GpUnaPeriod;
    generatedAt: string;
    groups: string[];
    section1: GpUnaGroupValueRow[];
    section2: GpUnaGroupValueRow[];
    section3: GpUnaGroupValueRow[];
    section4: GpUnaSaleRow[];
    section5: GpUnaSummaryRow[];
}

export interface GpUnaCalculationResult {
    report: GpUnaReportData;
    sheets: GpUnaGroupSheetData[];
}
