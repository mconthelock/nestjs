export interface OpenThaiExtractResponse {
    filename: string;
    page_count: number;
    avg_confidence: number;
    text: string;
    pages: Array<{
        page: number;
        text: string;
    }>;
}

export interface TaxSummaryPair {
    tax_amount: number;
    guarantee_amount: number;
}

export interface CustomsHeader {
    // ข้อมูลหัวเอกสารและตัวแทนออกของ
    printed_datetime: string | null;
    broker_name: string | null;
    aeo_ref_no: string | null;
    broker_tel: string | null;
    form_no: string | null;

    // ข้อมูลใบขนสินค้า
    declaration_type_code: string | null;
    declaration_type_name: string | null;
    declaration_no: string | null;

    // ข้อมูลผู้นำของเข้า
    importer_name_en: string | null;
    importer_name_th: string | null;
    tax_id: string | null;
    branch_no: string | null;
    importer_address: string | null;
    importer_tel: string | null;
    importer_fax: string | null;
    import_permits: string | null;

    // ตารางสรุปภาษีอากรที่ต้องชำระ (ค่าภาษี + เงินประกัน)
    tax_summary: {
        import_duty: TaxSummaryPair;
        excise_tax: TaxSummaryPair;
        interior_tax: TaxSummaryPair;
        vat: TaxSummaryPair; // tax_amount = ค่า A ใน Excel
        other_fees: TaxSummaryPair;
        total: TaxSummaryPair;
    };

    // Invoice และการชำระเงิน
    invoice_numbers: string[];
    invoice_date: string | null;
    bl_awb_no: string | null;
    payment_method: string | null;
    guarantee_method: string | null;
    bank_name: string | null;
    bank_account_name: string | null;
    bank_branch: string | null;
    goods_summary_desc: string | null;

    // การขนส่ง หีบห่อ ประเทศ และท่าเรือ
    vessel_name: string | null;
    voyage_no: string | null;
    import_date: string | null; // YYYY-MM-DD (ค.ศ.)
    package_qty: number | null;
    package_unit: string | null;
    package_text: string | null;
    country_of_origin: string | null;
    country_of_origin_code: string | null;
    country_of_loading: string | null;
    country_of_loading_code: string | null;
    port_of_entry: string | null;
    port_of_entry_code: string | null;
    exchange_rate_text: string | null;
    exchange_rate: number | null;
}

export interface CustomsDetailItem {
    item_no: number;
    page: number;
    hs_code: string;
    currency: string;
    foreign_value: number;
    thb_value: number;
    duty_rate: string | null;
    duty_paid: number;
    excise_tax: number;
    interior_tax: number;
    vat_base: number;
    vat_amount: number;
    net_weight: number | null;
    net_weight_unit: string | null;
    quantity: number | null;
    quantity_unit: string | null;
    permit_no: string | null;
    brand: string | null;
    origin_country: string | null;
    description_en: string | null;
    part_no: string | null;
    description_th: string | null;
    invoice_item_no: number | null;
    invoice_no: string | null;
    is_boi: boolean;
    boi_no: string | null;
}

export interface ParsedCustomsResult {
    header: CustomsHeader;
    details: CustomsDetailItem[];
    summary: {
        header_vat_a: number;
        non_boi_vat_base_total: number;
        non_boi_vat_total_b: number;
        diff_b_minus_a: number;
        total_items: number;
        non_boi_count: number;
        boi_count: number;
    };
}
