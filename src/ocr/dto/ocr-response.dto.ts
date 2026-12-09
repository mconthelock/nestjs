export interface RawOcrLine {
    text: string;
    confidence: number;
    row?: number;
    box: number[][] | number[];
}

export interface NormalizedBoxItem {
    text: string;
    confidence: number;
    x: number;
    y: number;
    width: number;
    height: number;
    xNorm: number; // 0.00 - 1.00 (ตัดขอบโต๊ะออกแล้ว)
    yNorm: number; // 0.00 - 1.00
    wNorm: number;
    hNorm: number;
}

export interface FormattedRow {
    rowIndex: number;
    yNorm: number;
    cells: NormalizedBoxItem[];
    rowText: string; // เช่น "SCR-001 | สกรูสแตนเลส M6 | 500 | 2.50 | 1,250.00"
}

export interface FormattedPageResult {
    page: number;
    avgConfidence: number;
    detectedSkewDeg: number;
    layoutText: string;
    tableMatrix: string[][];
    rows?: FormattedRow[]; // ส่งกลับเฉพาะตอนที่เปิด includeDetails=true (กัน JSON ใหญ่เกิน)
}

export interface OcrExtractResponse {
    success: boolean;
    source: 'EXCEL' | 'DIGITAL_PDF' | 'LOCAL_OCR';
    filename: string;
    pageCount: number;
    avgConfidence: number;
    elapsedMs: number;
    detectedSkewDeg: number;
    /** ค่าเบื้องต้นที่ลองสกัดให้ด้วย Anchor (ใช้ช่วย Pre-fill ฟอร์มได้ทันที) */
    quickFields: {
        poNo: string | null;
        invoiceNo: string | null;
        taxId: string | null;
    };
    /** ข้อความที่จัดเรียงแถว/คอลัมน์แล้ว อ่านง่ายมาก และพร้อมส่งต่อให้ LLM / Parser */
    layoutText: string;
    /** ข้อมูลตารางแบบ 2D Array [แถว][คอลัมน์] รวมทุกหน้า เอาไปวน Loop ได้เลย */
    tableMatrix: string[][];
    /** ข้อมูลแยกรายหน้า */
    pages: FormattedPageResult[];
}
