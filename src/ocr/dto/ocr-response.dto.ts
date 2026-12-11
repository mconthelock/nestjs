export interface OcrTemplateExtractResponse<T = Record<string, unknown>> {
    filename: string;
    doc_type: string;
    page_count: number;
    avg_confidence: number;
    elapsed_ms: number;
    data: T;
}
