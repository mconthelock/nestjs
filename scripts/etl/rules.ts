export type ProductTypeCode = 'GOODS' | 'SERVICE' | 'RENTAL';

export interface TaxonomyRule {
    categoryName: string;
    parentName?: string;
    productType?: ProductTypeCode;
    pattern: RegExp;
}

/**
 * Stage 1: Configurable keyword rules for classifying RENTAL / SERVICE / GOODS.
 * Evaluated in order: RENTAL first, then SERVICE, defaulting to GOODS.
 */
export const RENTAL_KEYWORDS: RegExp[] = [
    /\bRENTAL\b/i,
    /\bLEASE\b/i,
    /\bHIRE\b/i,
    /สัญญาเช่า/,
    /ค่าเช่า/,
];

export const SERVICE_KEYWORDS: RegExp[] = [
    /\bSERVICE\b/i,
    /\bCALIBRAT(ION|E)\b/i,
    /\bREPAIR(ING|ATION)?\b/i,
    /\bMAINTENANCE\b/i,
    /\bINSPECTION\b/i,
    /\bDISPOSAL\b/i,
    /\bWASTE\b.*\b(TRANSFER|TREATMENT|CHARGE|DISPOSAL)\b/i,
    /\b(VISA|PERMIT|LICENSE|TESTING|TRAINING|CONSULT(ING|ANT)?)\s*FEE\b/i,
    /\bCHARGE\b/i,
    /\bREWORK\b/i,
    /\bANNUAL\s+MAINTENANCE\b/i,
    /ค่าจ้าง/,
    /ค่าซ่อม/,
    /ค่าบริการ/,
    /ค่าสอบเทียบ/,
    /ค่าธรรมเนียม/,
    /ค่าบำบัด/,
];

/**
 * Stage 2: Configurable regex ruleset mapping SKUs to the 11 root + initial sub-categories.
 * Sub-category rules appear before broader root rules for higher specificity.
 */
export const TAXONOMY_RULES: TaxonomyRule[] = [
    // 11. Services, Rentals & Fees (Sub-categories first)
    {
        categoryName: 'Equipment Rental',
        parentName: 'Services, Rentals & Fees',
        productType: 'RENTAL',
        pattern: /\b(RENTAL|LEASE|FORKLIFT\s+RENTAL)\b|สัญญาเช่า|ค่าเช่า/i,
    },
    {
        categoryName: 'Calibration & Testing',
        parentName: 'Services, Rentals & Fees',
        productType: 'SERVICE',
        pattern: /\b(CALIBRAT|TESTING|INSPECTION\s+SERVICE|TEST\s+FEE)\b|สอบเทียบ/i,
    },
    {
        categoryName: 'Waste Management & Disposal',
        parentName: 'Services, Rentals & Fees',
        productType: 'SERVICE',
        pattern: /\b(WASTE|SLUDGE|DISPOSAL|GARBAGE|SEWAGE)\b|บำบัดของเสีย|กำจัดของเสีย/i,
    },
    {
        categoryName: 'Services, Rentals & Fees',
        productType: 'SERVICE',
        pattern: /\b(SERVICE|REPAIR|MAINTENANCE|FEE|CHARGE|REWORK|CONSULT|TRAINING)\b|ค่าจ้าง|ค่าซ่อม|ค่าบริการ|ค่าธรรมเนียม/i,
    },

    // 1. Cutting Tools & Tooling (Sub-categories first)
    {
        categoryName: 'Drills',
        parentName: 'Cutting Tools & Tooling',
        pattern: /\b(DRILL|STEP\s*DRILL|CENTER\s*DRILL|TWIST\s*DRILL)\b|ดอกสว่าน/i,
    },
    {
        categoryName: 'Endmills',
        parentName: 'Cutting Tools & Tooling',
        pattern: /\b(END\s*MILL|BALL\s*NOSE|CARBIDE\s*MILL)\b|เอ็นมิล/i,
    },
    {
        categoryName: 'Taps & Dies',
        parentName: 'Cutting Tools & Tooling',
        pattern: /\b(TAP|THREAD\s*DIE|SPIRAL\s*TAP|HAND\s*TAP)\b|ดอกต๊าป/i,
    },
    {
        categoryName: 'Inserts & Holders',
        parentName: 'Cutting Tools & Tooling',
        pattern: /\b(INSERT|HOLDER|SANDVIK|MITSUBISHI\s*CARBIDE|TOOL\s*HOLDER|COLLET|ARBOR)\b|เม็ดมีด|ด้ามมีด/i,
    },
    {
        categoryName: 'Cutting Tools & Tooling',
        pattern: /\b(CUTTER|REAMER|SAW\s*BLADE|GRINDING\s*WHEEL|FILE|CRIMPING\s*TOOL|WRENCH|PLIER|SCREWDRIVER)\b|ตะไบ|เครื่องมือ/i,
    },

    // 2. Fasteners & Hardware (Sub-categories first)
    {
        categoryName: 'Hex Bolts',
        parentName: 'Fasteners & Hardware',
        pattern: /\b(HEX\s*BOLT|HEXAGON\s*BOLT|BOLT\s*M\d+|STUD\s*BOLT|U-BOLT|EYE\s*BOLT)|สลักเกลียว/i,
    },
    {
        categoryName: 'Socket Cap Screws',
        parentName: 'Fasteners & Hardware',
        pattern: /\b(SOCKET\s*(HEAD|CAP)?\s*SCREW|SHCS|CAP\s*SCREW|SET\s*SCREW|SCREW\s*M\d+)|สกรู/i,
    },
    {
        categoryName: 'Nuts & Washers',
        parentName: 'Fasteners & Hardware',
        pattern: /\b(HEX\s*NUT|LOCK\s*NUT|SPRING\s*WASHER|FLAT\s*WASHER|NUT\s*M\d+|WASHER)|หัวน็อต|แหวน/i,
    },
    {
        categoryName: 'Fasteners & Hardware',
        pattern: /\b(BOLT|SCREW|NUT|RIVET|CLAMP|HOSE\s*CLAMP|DOWEL\s*PIN|COTTER\s*PIN|CLIP|ANCHOR|HINGE|CASTER|WHEEL)\b/i,
    },

    // 3. Bearings & Transmission
    {
        categoryName: 'Bearings & Transmission',
        pattern: /\b(BEARING|BUSHING|V-BELT|TIMING\s*BELT|SPROCKET|PULLEY|CHAIN|COUPLING|GEARBOX|SHAFT|OIL\s*SEAL|LINEAR\s*GUIDE)\b|ตลับลูกปืน/i,
    },

    // 4. Pneumatics & Hydraulics
    {
        categoryName: 'Pneumatics & Hydraulics',
        pattern: /\b(PNEUMATIC|HYDRAULIC|SOLENOID\s*VALVE|AIR\s*CYLINDER|AIR\s*HOSE|COUPLER|FITTING|REGULATOR|PRESSURE\s*GAUGE|VALVE\s*PT|SMC|CKD|FESTO)\b|ท่อลม|วาล์ว/i,
    },

    // 5. Electrical & Automation
    {
        categoryName: 'Electrical & Automation',
        pattern: /\b(SENSOR|OMRON|RELAY|BREAKER|CONTACTOR|INVERTER|PLC|TRANSFORMER|CABLE|WIRE|CONNECTOR|SWITCH|LAMP|LED|POWER\s*SUPPLY|BATTERY|FUSE|MOTOR|TERMINAL)\b/i,
    },

    // 6. Chemicals & Lubricants
    {
        categoryName: 'Chemicals & Lubricants',
        pattern: /\b(OIL|GREASE|LUBRICANT|SPRAY|THINNER|SOLVENT|PAINT|ADHESIVE|GLUE|EPOXY|SILICONE|ACID|CHEMICAL|COOLANT|LPG|GAS|SOLDER)\b|ทินเนอร์|น้ำมัน|สี/i,
    },

    // 7. IT, Office & Furniture
    {
        categoryName: 'IT, Office & Furniture',
        pattern: /\b(PC|LAPTOP|NOTEBOOK|MONITOR|PRINTER|TONER|CARTRIDGE|KEYBOARD|MOUSE|UPS|SERVER|ROUTER|DESK|TABLE|CHAIR|CABINET|STATIONERY|PEN|PAPER|FILE\s*COVER|BINDER|FOLDER)\b|โต๊ะ|เก้าอี้|ตู้|ปากกา|แฟ้ม/i,
    },

    // 8. Safety & PPE
    {
        categoryName: 'Safety & PPE',
        pattern: /\b(SAFETY\s*SHOE|GLOVE|HELMET|GOGGLE|MASK|RESPIRATOR|EAR\s*PLUG|VEST|HARNESS|FIRE\s*EXTINGUISHER|FIRST\s*AID|PPE|CHAIN\s*STAND)\b|รองเท้าเซฟตี้|ถุงมือ|หมวกนิรภัย/i,
    },

    // 9. Packaging Materials
    {
        categoryName: 'Packaging Materials',
        pattern: /\b(PALLET|PALET|CARTON|BOX|PACKING\s*TAPE|STRETCH\s*FILM|BUBBLE|STRAPPING|STICKER|LABEL|PLASTIC\s*BAG|CORRUGATED|WOODEN\s*CASE)\b|พาเลท|กล่อง|สติกเกอร์/i,
    },

    // 10. Molds, Dies, Jigs & Parts
    {
        categoryName: 'Molds, Dies, Jigs & Parts',
        pattern: /\b(JIG|FIXTURE|MOLD|MOULD|DIE\s*SET|PUNCH|DWG\.|DRAWING|SPARE\s*PART|JOB\s*ORDER\s*PART|EJECTOR\s*PIN)\b|แม่พิมพ์/i,
    },
];
