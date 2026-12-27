# ID Tag PDF Printing Module — Technical Specification

> เอกสารสรุป Specification ปัจจุบันของโมดูลอัปโหลดและประมวลผลไฟล์ PDF สำหรับปริ้น ID Tag (`src/amecmfg/idtag/`) เพื่อใช้เป็นฐานอ้างอิงสำหรับการปรับปรุงประสิทธิภาพ (Performance Optimization) โดยคงความถูกต้องของผลลัพธ์ (Output Parity)

---

## 1. Module Overview & File Inventory

- **Module:** `src/amecmfg/idtag/idtag.module.ts`
- **Controller:** `src/amecmfg/idtag/idtag.controller.ts` (`@Controller('idtag')`)
- **Database Connections:**
  - `mitsuConnection` (Oracle `WORKLOAD` schema) — ใช้เก็บ/อ่านข้อมูลการพิมพ์ PDF (`IdTagRepository`)
  - `datacenterConnection` — ใช้กับ `IdtagService` (query ข้อมูล schedule/tag)
  - AS400 (`R027mp1Service`, `T002kpService`, `ConectionService`) — ใช้ดึงข้อมูล First Lot (`R027MP1`)

### Core Files (`src/amecmfg/idtag/printed/`)

| File | Responsibility |
| :--- | :--- |
| `printed.service.ts` | Entry point สำหรับ upload (`processPdfDocument`), in-memory bounded concurrency queue (`maxParallelPdfJobs`: 3–5, default 3), `AsyncLocalStorage` context (`pdfContext`), `saveTagsData`, จัดการไฟล์ (list/download/log/delete/status) |
| `PrintedQueue.service.ts` | Orchestrator 10 ขั้นตอน (`runPdfProcessJob`) และตรวจสอบสิทธิ์พิมพ์ (`allowPrint`) |
| `printedMerge.service.ts` | แยกหน้าและแกะข้อความ (`splitFiles`), รวม PDF (`mergePdfsFast`), บีบอัด PDF ด้วย Ghostscript (`compressPdfWithGhostscript`) |
| `printedExtract.service.ts` | Regex extractors สำหรับ Order/Qty, Item/Packing, Process List, Drawing No. |
| `printedImage.service.ts` | ย่อรูปเป็น thumbnail (`sharp`) และแปะรูป + ป้ายน้ำหนักแนวตั้งลง PDF (`putImages`) |
| `printedCn.service.ts` | แปะเลข CN No. + ข้อความจัดส่ง (`putCNNo`) และ First Lot (`putFirstLot`) |
| `printedTopLabel.service.ts` | แปะป้ายบน/ล่าง (`JAPAN`, `URGENT`, `MET EARTHQUAKE`) และตราประทับ `URGENT` (`processLabelDetail`) |
| `printedNc.service.ts` | งาน NC Detail: ส่งเมล Excel (`notifyNcDetail`) และแปะ `TAGMARK` + สร้าง/รวมไฟล์ลูก (`processNcDetail`) |
| `idtag.repository.ts` | `BaseRepository` (`mitsuConnection`) สำหรับ query/insert/update/delete |

### Shared Helpers & External Dependencies

- **Upload:** `src/common/helpers/file-upload.helper.ts` (`diskStorage` → `${AMEC_FILE_PATH}/${STATE}/tmp/`)
- **File Move:** `src/common/utils/files.utils.ts` (`moveFileFromMulter`)
- **PDF Draw:** `src/common/helpers/file-pdf.helper.ts` (`writeLineBox`)
- **Image Resize:** `src/common/helpers/resize-image.helper.ts` (`compressDimension` using `sharp`)
- **Libraries (`package.json`):** `pdf-lib ^1.17.1`, `pdf-parse ^2.4.5`, `sharp ^0.34.5`, `bullmq ^5.73.0` (ติดตั้งไว้แล้วแต่ยังไม่ได้ใช้งานในโมดูลนี้)
- **External Binary:** `public/gs/gs10.07.1/bin/gswin64c.exe` (Ghostscript 10.07.1)

---

## 2. API Endpoints (PDF Printing Workflow)

| Method | Endpoint | Input | Behavior / Output |
| :--- | :--- | :--- | :--- |
| `POST` | `/idtag/process-pdf` | Multipart `files[]` (max 20) + Body `{ schd_number, schd_txt, schd_p, filedir, bmdate }` | ย้ายไฟล์ → นับหน้า → insert `IDTAGS_FILES` (`FILE_STATUS=0`) → enqueue background job → คืน `{ status: 'queued', total, data: [{ jobId, data }] }` |
| `GET` | `/idtag/print-master` | — | คืนรายการ master จาก `IDTAGS_LIST` |
| `POST` | `/idtag/print-list` | `SearchIdtagFilesDto` | ค้นหารายการไฟล์จาก `IDTAGS_FILES` |
| `GET` | `/idtag/download/:id` | `id` (`FILES`) | คืน `{ filePath, fileName }` |
| `GET` | `/idtag/process-logs/:id` | `id` (`FILES`) | อ่านไฟล์ log ของไฟล์นั้น |
| `GET` | `/idtag/delete/:id` | `id` (`FILES`) | ลบโฟลเดอร์ไฟล์ทั้งหมดบน disk + ลบแถวใน `IDTAGS_FILES`, `IDTAGS_PAGES`, `IDTAGS_ORDERS` |
| `POST` | `/idtag/update-files` | `{ files: number, status: number }` | อัปเดต `FILE_STATUS`, `PAGE_STATUS`, `PRINTED_DATE`, `FILE_PRINTEDPAGE` |
| `GET` | `/idtag/notify-nc-detail` | — | Export Excel จาก `IDTAGS_NCDATA` (`TASKNAME IS NULL`) แล้วส่งอีเมล |
| `GET` | `/idtag/process-nc-detail` | — | ดึง `IDTAGS_NCDATA` (`TASKNAME IS NOT NULL`, `PAGE_NC='0'`) → แปะ `TAGMARK` ลงไฟล์แยกรายหน้า → สร้างไฟล์ลูก (`FILES_PARENT`) และรวม PDF |
| `GET` / `POST` | `/idtag/compress`, `/idtag/lable/:fileID`, `/idtag/cn/:fileID`, `/idtag/read-pdf` | — | Debug / Test endpoints |

---

## 3. Data Model, Environment & Storage Layout

### 3.1 Database Tables (`WORKLOAD` schema on `mitsuConnection`)

- **`IDTAGS_FILES`** (`idtag-files.entity.ts`)
  - PK: `FILES` (auto-generated)
  - Columns: `SCHDDATE`, `SCHDNUMBER`, `SCHDCHAR`, `SCHDP`, `FILE_ONAME`, `FILE_NAME`, `FILE_FOLDER`, `FILE_TOTALPAGE`, `FILE_STATUS`, `CREATE_DATE`, `PRINTED_DATE`, `FILE_PRINTEDPAGE`, `FILES_PARENT`
  - **`FILE_STATUS` Enum:**
    - `0` = On process
    - `1` = Hold (รอข้อมูล NC)
    - `2` = Pending Print (พร้อมพิมพ์)
    - `3` = Printed
    - `4` = Error
- **`IDTAGS_PAGES`** (`idtag-pages.entity.ts`)
  - Composite PK: `(FILES_ID, PAGE_NUM)`
  - Columns: `PAGE_TAG`, `PAGE_IMG`, `PAGE_CN`, `PAGE_FRIST`, `PAGE_NC`, `PAGE_STATUS`, `PAGE_ITEM`, `PAGE_ITEMPACKING`, `PAGE_PROCESS`, `PAGE_DRAWING`
- **`IDTAGS_ORDERS`** (`IDTAGS_ORDERS.entity.ts`)
  - Composite PK: `(FILE_ID, FILE_PAGE, FILE_ORDER)`
  - Columns: `FILE_TAG`, `FILE_ORDER_QTY`
- **`IDTAGS_LIST`** (`idtag-list.entity.ts`)
  - Composite PK: `(MST_DIR, MST_FILE)`
  - Columns: `MST_STATUS` (`'0'` = ไฟล์ที่ต้องรอ NC detail)

### 3.2 Database Views (`WORKLOAD` schema)

- **`IDTAGS_IMAGES`** (`idtag-images.entity.ts`): Join `IDTAGS_PAGES` กับข้อมูลรูป Drawing → `DWG_IMG`, `DWG_WEIGHT`, `DWG_WEIGHT_UNIT`, `DWG_UNIT`
- **`IDTAGS_CNDATA`** (`idtag-cndata.entity.ts`): Join `IDTAGS_PAGES` กับข้อมูล CN → `DOCNO`, `SENTTO`, `PRDCTNAME`
- **`IDTAGS_LABEL`** (`idtag-label.entity.ts`): Join `IDTAGS_PAGES` กับ flag พิเศษ → `URGETNT`, `JAPAN`, `EARTHQ`
- **`IDTAGS_NCDATA`** (`idtag-ncdetail.entity.ts`): Join `IDTAGS_PAGES` + `IDTAGS_FILES` + ข้อมูล NC → `TASKNAME`, `SEQNO`, `TAGMARK`, `F01R01..19`

### 3.3 External Data Source

- **AS400 `R027MP1`** (`R027mp1Service.findAll`):
  - Filter: `R27M13 = dayjs(bmdate).format('YYYYMMDD')` AND `R27M09 != ''`
  - Mapping: `R27M11` = `PAGE_TAG`, `R27M09` = First Lot text

### 3.4 Storage Paths & Environment Variables

| Env Var | Usage |
| :--- | :--- |
| `AMEC_FILE_PATH`, `STATE` | Multer temp upload dir: `${AMEC_FILE_PATH}/${STATE}/tmp/` |
| `IDTAG_FILE_PATH` | Root directory บน NAS/UNC share (เช่น `\\amecnas\AMECWEB\IDTAG\`) |
| `IDTAG_PDF_MAX_CONCURRENT_JOBS` | จำนวน PDF job ที่รันพร้อมกันได้ (clamp ระหว่าง `3`–`5`, default `3`) |
| `GS_BIN_PATH` *(Target)* | Optional override path สำหรับ Ghostscript binary (รองรับ Cross-OS: Windows `gswin64c.exe` / macOS & Linux `gs`) |
| `IDTAG_PRE_COMPRESS_MIN_MB` *(Target)* | Threshold ขนาดไฟล์ (MB) ที่จะทำ Pre-Compress ด้วย Ghostscript บน Local SSD (default `20`) |

- **Output / Working Directory:**
  `${IDTAG_FILE_PATH}/PRINT/{schd_txt}{schd_p}/{filedir}/{filenameWithoutExt}/`
- **Source Images:** `${IDTAG_FILE_PATH}/images/{DWG_IMG}`
- **Cached Thumbnails:** `${IDTAG_FILE_PATH}/thumbnail/{DWG_IMG}` (width ≤ 500px, `image/jpeg`, quality 82, mozjpeg)
- **Log File:** `IDTAG/{schd_txt}{schd_p}/{filedir}/{filenameWithoutExt}.log`

---

## 4. Text Extraction Spec (`PrintedExtractService`)

> **หมายเหตุ (Document Type):** ไฟล์ PDF ที่อัปโหลดเข้าระบบทั้งหมดเป็น **Digital PDF (มี Text Layer)** ไม่มีไฟล์ภาพสแกน จึงไม่จำเป็นต้องใช้ OCR (เช่น OpenThai OCR) ซึ่งช้ากว่าและเสี่ยงอ่านรหัส Alphanumeric (`0/O`, `1/I/L`, `5/S`) ผิดพลาด

### 4.1 วิธีแกะข้อมูลปัจจุบัน (Line-Index + Regex — มีจุดอ่อนเมื่อบรรทัดเลื่อน)

- **Page Indexing & Cover Pages (Confirmed Requirement):**
  - **หน้าแรก (`index = 0`):** Cover Page ต้นไฟล์ → **ตัดออก** ไม่เก็บข้อมูลลง DB และไม่มีในไฟล์ PDF ผลลัพธ์สุดท้าย (`pdfDoc.removePage(0)`)
  - **หน้าข้อมูล (`index = 1 .. totalPages - 2`):** หน้า ID Tag จริง → แกะข้อมูลลง `IDTAGS_PAGES` (`PAGE_NUM = 1 .. totalPages - 2`) & `IDTAGS_ORDERS`, แปะ Overlay และอัปเดตสถานะใน `allowPrint`
  - **หน้าสุดท้าย (`index = totalPages - 1`):** End Cover Page ปิดท้ายไฟล์ → **ไม่แกะข้อมูลลง DB / ไม่แปะ Overlay** แต่ **ต้องคงไว้ท้ายไฟล์ PDF ผลลัพธ์สุดท้าย** เพื่อให้ user รู้ว่าจบไฟล์แล้ว
  - ดังนั้น `FILE_TOTALPAGE = totalPages - 1` (จำนวนหน้าทั้งหมดของไฟล์ผลลัพธ์ = หน้าข้อมูล + หน้าปิดท้าย) ส่วนจำนวนแถวใน `IDTAGS_PAGES` = `totalPages - 2` (ตรงกับที่ `allowPrint` ใช้ `dbdata.pageCount - 1`)
- **Tag No.:** บรรทัดแรก (`textContent.split('\n')[0]`), `substring(0, 12).replace(/\s/g, '')`
  - **Save Filter (`IDTAGS_PAGES`):** บันทึกเฉพาะหน้าที่มี `tagNo.length > 10`
- **Order Entries (`extractOrderEntries`):**
  - Regex: `/(?<![A-Z0-9])([A-Z0-9]{9})\s+(\d+)(?![A-Z0-9])/g`
  - **Save Filter (`IDTAGS_ORDERS`):** ข้าม `orderNo === 'XXXXXXXXX'`
- **Item & Packing (`extractItemPackingEntries`):**
  - อ่านจาก `normalizedLines[3]` (บรรทัดที่ 4 หลัง trim และตัดบรรทัดว่าง)
  - Regex: `/(?<![A-Z0-9])([A-Z0-9]{5,9})\s+(?:G|-)?\d{2}\s+(?:[A-Z])?\s*(\d{3})\s+((?:\d{5}|[A-Z0-9*]{2,6}|\d{3}[A-Z0-9]{2}))(?![A-Z0-9])/i`
  - Group 2 = `item`, Group 3 = `itemPacking`
- **Process List (`extractProcessListEntries`):**
  - หาบรรทัดแรกที่ match `/^(?:[A-Z0-9]{9}\s+\d+\s*)+$/` แล้วเลื่อนลงไปจนพ้นกลุ่ม order lines → คืนบรรทัดถัดไป
- **Drawing No. (`extractDrawingEntries`):**
  - อ่านจาก `normalizedLines[4]` (บรรทัดที่ 5)
  - Regex: `/\b(?![A-Z]+\b)[A-Z0-9]{5,9}(?:\s?[G\-]\d+)?(?:\sL\d+)?\b/i`

### 4.2 แนวทางที่กำหนดสำหรับการปรับปรุง (Implemented: Calibrated Bounding Box Extraction ด้วย `pdfjs-dist`)

- ใช้ `pdfjs-dist` (`PDFParse.load()` → `page.getTextContent()`) อ่านไฟล์ต้นฉบับในรอบเดียวและดึงค่าจากพิกัด `(x, y)` ที่ calibrate จากไฟล์จริง `TAGASSY.pdf` (ขนาดหน้า `576 × 864 pt`, ทดสอบครบ 495 หน้า แกะได้ **100% ทุกฟิลด์ทั้งก่อนและหลัง Ghostscript**):

| Field | Bounding Box (`x`, `y`) | Rule / Example |
| :--- | :---: | :--- |
| **`PAGE_TAG`** | `x: 70..175`, `y: 825..835` | ตัดช่องว่างออก (เช่น `C61224 001EP` → `C61224001EP`) |
| **`PAGE_ITEM`** | `x: 275..315`, `y: 780..788` | เช่น `115` |
| **`PAGE_ITEMPACKING`** | `x: 315..420`, `y: 780..788` | token แรกก่อนช่องว่าง (เช่น `11501 G8AS01` → `11501`) |
| **`PAGE_DRAWING`** | `x: 175..310`, `y: 762..770` | เช่น `BA018D051 G01`, `YA157B802 -02` |
| **`PAGE_PROCESS`** | `x: 10..560`, `y: 573..581` | เช่น `A1MK A1BD01 G8AS01` |
| **`IDTAGS_ORDERS`** | `x: 10..560`, `y: 585..672` | Regex `([A-Z0-9]{9})\s+(\d+)` เฉพาะในกรอบตาราง Order |

- มี fallback อัตโนมัติเป็น coordinate-grouped lines + regex สำหรับ PDF นอกรูปแบบมาตรฐาน `576 × 864`

---

## 5. PDF Overlay Rendering Spec (ต้องคงพิกัดและรูปแบบให้เหมือนเดิม)

> หมายเหตุ: `writeLineBox` ใช้พิกัด `boxY` แบบ **top-down** (`yTop = pageHeight - boxY`) และ font `StandardFonts.Helvetica` ส่วน `page.drawImage` / `drawRectangle` / `drawText` ของ `pdf-lib` ใช้พิกัด **bottom-up**

| Overlay | Condition | Method / Coordinates / Style |
| :--- | :--- | :--- |
| **Drawing Image + Weight Box** | `IDTAGS_IMAGES` (`PAGE_IMG IS NULL`, `DWG_IMG` exists) | 1. กรอบใหญ่ (`writeLineBox`): `boxX=283, boxY=685, boxWidth=270, boxHeight=100`, border black 1px, bg white<br>2. รูป (`drawImage`): `imgHeight=100`, `imgWidth=ceil((w/h)*100)`, `imgX=270-imgWidth+283`, `imgY=79` (รองรับ `.jpg`, `.jpeg`, `.png`)<br>3. กรอบน้ำหนัก (`drawRectangle`): `x=imgX-25, y=79, w=20, h=100`, border black 1px<br>4. ข้อความน้ำหนัก (`drawText`): `"{weight ?? 0} {weightUnit}/{unit}"`, `x=labelX+13, y=94, size=14, rotate=90°` |
| **CN No.** | `IDTAGS_CNDATA` (`PAGE_CN IS NULL`, `DOCNO != null`) | `writeLineBox`: `boxX=345, boxY=164, boxWidth=129, boxHeight=15, fontsize=14, align='center'` |
| **CN Send To** | `DOCNO != null` และ `SENTTO` truthy | `writeLineBox`: `"PLEASE SEND TO {SENTTO} [ON DD/MM/YYYY]"`, `boxX=15, boxY=790, boxWidth=300, boxHeight=15, fontsize=12, align='left'`, bg white |
| **First Lot** | AS400 `R027MP1` (`R27M13=bmdate`, `R27M09 != ''`) | `writeLineBox`: `text=R27M09`, `boxX=15, boxY=810, boxWidth=170, boxHeight=15, fontsize=12, align='left'` |
| **URGENT Watermark** | `IDTAGS_LABEL` (`URGETNT > 0`) | `writeLineBox`: `text="URGENT"`, `boxX=400, boxY=225, boxWidth=115, boxHeight=25, fontsize=24, align='center'`, color red `rgb(1,0,0)`, `textOpacity=0.5`, border red 2px `borderOpacity=0.5` |
| **Top / Bottom Label** | `JAPAN > 0` / `URGETNT > 0` / `EARTHQ > 0` | ต่อข้อความ `"JAPAN "` + `"URGENT "` + `"MET EARTHQUAKE "` แล้ว `.trim()`<br>วาด 2 ตำแหน่ง (`writeLineBox`):<br>• บน: `boxX=260, boxY=10, boxWidth=300, boxHeight=15, fontsize=14, align='right'`, red<br>• ล่าง: `boxX=260, boxY=810, boxWidth=300, boxHeight=15, fontsize=14, align='right'`, red |
| **NC Tagmark** (`processNcDetail`) | `IDTAGS_NCDATA` (`TASKNAME IS NOT NULL`, `PAGE_NC='0'`) | `writeLineBox`: `text=TAGMARK`, `boxX=260, boxY=790, boxWidth=300, boxHeight=15, fontsize=14, align='right'` |
| **Ghostscript Compress** | Step 8 | `-sDEVICE=pdfwrite -dCompatibilityLevel=1.7 -dNOPAUSE -dQUIET -dBATCH -dPDFSETTINGS=/ebook` |

---

## 6. Current End-to-End Processing Pipeline

```mermaid
flowchart TD
    A["POST /idtag/process-pdf (Multer -> tmp)"] --> B["Move to NAS + Read + PDFDocument.load (Count Pages)"]
    B --> C["Insert IDTAGS_FILES (STATUS=0) + Enqueue Job"]
    C --> D["Step 1: Re-read NAS PDF + PDFDocument.load"]
    D --> E["Step 2: Loop page 1..N-1 -> Copy 1 page -> Save -> PDFParse -> Write tagNo.pdf to NAS"]
    E --> F["Step 3: Save IDTAGS_FILES + Bulk Insert IDTAGS_PAGES & IDTAGS_ORDERS"]
    F --> G["Step 4: putImages -> Sharp thumb -> Read/Load/Embed/Save tagNo.pdf -> Update DB 1-by-1"]
    G --> H["Step 5a: putCNNo -> Read/Load/Draw/Save tagNo.pdf"]
    H --> I["Step 5b: putFirstLot -> Query AS400 R027MP1 -> Try Read/Load/Draw/Save per row"]
    I --> J["Step 6: processLabelDetail -> Read/Load/Save Urgent (Pass 1) + Label (Pass 2)"]
    J --> K["Step 7: fs.stat + log every page -> Batch read 100 -> Load/Copy/Save merged PDF to NAS"]
    K --> L["Step 8: Ghostscript gswin64c.exe compress directly on NAS"]
    L --> M["Step 9: Rename compressed PDF -> originalfilename"]
    M --> N["Step 10: allowPrint -> Update FILE_STATUS=2 (+ PAGE_NC=0 if in IDTAGS_LIST)"]
```

---

## 7. Performance Bottlenecks Analysis (เรียงตามผลกระทบ)

| Priority | Bottleneck | สาเหตุในโค้ดปัจจุบัน | ผลกระทบ |
| :---: | :--- | :--- | :--- |
| **P0** | **Split-Modify-Merge บน NAS (Read/Parse/Save สูงสุด 6–7 รอบ/หน้า)** | Step 2 แตกทุกหน้าลง NAS → Step 4, 5a, 5b, 6 (2 รอบ) เปิด-load-save-เขียนทับ NAS ทีละหน้า → Step 7 อ่านทุกไฟล์กลับมา load และ merge ใหม่ | Network/SMB I/O + PDF serialize/deserialize ซ้ำซ้อนมหาศาล เป็นตัวกินเวลาหลัก |
| **P0** | **`splitFiles` สร้าง PDF + `PDFParse` ใหม่ทุกหน้าแบบ Sequential** | วน `for (i = 1; i < pageCount; i++)` สร้าง `PDFDocument` + `copyPages` + `save()` + `new PDFParse()` + `destroy()` ทีละหน้า | กิน CPU และเวลาเพิ่มเป็นเส้นตรงตามจำนวนหน้า |
| **P1** | **Ghostscript ทำงานตรงบน UNC/NAS Share** | `compressPdfWithGhostscript` ส่ง path บน NAS ให้ `gswin64c.exe` อ่าน/เขียนโดยตรง (ไม่เหมือน `protectedFile` ที่ copy ลง `os.tmpdir()`) | SMB random I/O ทำให้ Ghostscript ช้ากว่าบน local SSD หลายเท่า |
| **P1** | **ไม่ Cache รูปภาพและ Font ภายใน Job** | `embedImageToPdf` อ่านไฟล์รูปจาก NAS + `embedJpg/embedPng` ใหม่ทุกหน้า แม้หลายหน้าใช้ `DWG_IMG` เดียวกัน; `writeLineBox` เรียก `embedFont(Helvetica)` ใหม่ทุกกล่อง | เสีย I/O + CPU + ทำให้ขนาดไฟล์ PDF ก่อนบีบอัดโตโดยไม่จำเป็น (duplicate image objects) |
| **P1** | **Excessive File Logging & `fs.stat` ต่อหน้า** | Step 7 วน `await fs.stat()` + `await writeLog()` ทีละหน้าก่อน merge; Step 4–6 เรียก `await writeLog()` (file append) ทีละหน้าแบบ sequential | เกิด disk/NAS syscall หลายร้อยถึงหลายพันครั้งต่อไฟล์ |
| **P2** | **Database N+1 Updates & Unfiltered AS400 Loop** | `putImages` อัปเดต `IDTAGS_PAGES` ทีละ 1 แถว; `IdTagRepository.updatePages` ทำ `Promise.all(pages.map(update))` = ยิง N queries แยกกัน; `putFirstLot` ลองเปิดไฟล์ทุก tag ของทั้ง `bmdate` โดยไม่กรองตาม tag ในไฟล์นี้ | เพิ่ม DB round-trip และเกิด ENOENT disk lookup จำนวนมาก |
| **P2** | **Read + `PDFDocument.load` ซ้ำตอน Upload** | `processPdfDocument` อ่านไฟล์และ load PDF แค่นับ `pageCount` แล้วทิ้ง จากนั้น `runPdfProcessJob` อ่านและ load ซ้ำ | เสียเวลาซ้ำตั้งแต่อัปโหลด (ทำให้ HTTP response ช้าด้วย) |
| **P2** | **CPU-Bound บน Main Event Loop** | `pdf-lib` และ `pdf-parse` รันบน main thread ของ NestJS พร้อมกัน 3–5 jobs | บล็อก event loop กระทบ API อื่นในโปรเซสเดียวกัน |

---

## 8. Constraints & Existing Bugs to Address During Refactor

1. **Dependency ของไฟล์แยกรายหน้า (`<PAGE_TAG>.pdf`)**
   - `PrintedNcService.processNcDetail` รวมถึง test endpoints (`GET /idtag/lable/:fileID`, `GET /idtag/cn/:fileID`) ยังอ่านไฟล์แยกรายหน้า `<PAGE_TAG>.pdf` จาก `pdfDirectory`
   - **ข้อกำหนด:** หากเปลี่ยนเป็น Single-Pass In-Memory โดยไม่เขียนไฟล์ย่อยลง NAS จะต้องปรับ `processNcDetail` ให้ดึงหน้าจากไฟล์รวม (`originalfilename`) โดยอ้างอิง `PAGE_NUM` แทน (หรือเขียนไฟล์ย่อยเฉพาะไฟล์ที่ match `IDTAGS_LIST` ว่าต้องรอ NC)
2. **ขาด `await` ใน `allowPrint`** (`PrintedQueue.service.ts:363-370`)
   - `this.repo.updatePages(...)` ไม่ได้ `await` (หมายเหตุ: `dbdata.pageCount - 1` = `totalPages - 2` ถูกต้องแล้ว เพราะหน้าแรกและหน้าสุดท้ายเป็น cover page โดยหน้าสุดท้ายจะคงไว้ท้ายไฟล์ผลลัพธ์แต่ไม่อยู่ใน `IDTAGS_PAGES`)
3. **Bug: ขาด `await` ใน `updatePrintFileStatus`** (`printed.service.ts:422-428`)
   - เรียก `this.repo.updatePages(...)` โดยไม่ `await`
4. **Bug: `putCNNo` ไม่ได้อัปเดต `PAGE_CN`**
   - Query เงื่อนไข `PAGE_CN IS NULL` แต่หลังแปะ CN แล้วไม่ได้อัปเดต `PAGE_CN = '1'`
5. **Memory Leak ใน `pdfJobStatusMap`** (`printed.service.ts:78`)
   - เก็บสถานะทุก job ใน `Map` ใน RAM โดยไม่มี TTL/eviction และข้อมูลหายเมื่อ restart server
6. **Bug: ไม่เช็ค Empty Array ใน `downloadFile`, `findFilesLog`, `deletePdf`, `updatePrintFileStatus`** (`printed.service.ts:368-428`)
   - `findAllFiles` คืน `[]` (truthy) แต่โค้ดเช็ค `if (!fileData)` หรืออ้าง `fileData[0]` ตรงๆ → หากไม่พบ `id` จะ throw `TypeError` แทนที่จะโยน `'File not found'`
7. **Multi-Table Write ใน Background Job ไม่มี Transaction** (`idtag.repository.ts:76-110`)
   - `createPrintedFile` เขียน 3 ตาราง (`IDTAGS_FILES`, `IDTAGS_PAGES`, `IDTAGS_ORDERS`) ต่อกันใน background job โดยไม่มี transaction ครอบ หากพังกลางทางจะเหลือข้อมูลค้างไม่สมบูรณ์ (ควรหุ้มด้วย `dataSource.transaction(...)` ใน repository เมื่อรันนอก HTTP interceptor)
8. **Hardcode Windows Binary (`gswin64c.exe`)** (`printedMerge.service.ts:97-104`, `file-pdf.helper.ts:60`)
   - รันบน macOS / Linux ไม่ได้ → แก้ด้วย Cross-OS Ghostscript Resolver (หัวข้อ 9.3)
9. **Query & SQL Safety ใน `IdTagRepository`**
   - `findAllLabel` (`idtag.repository.ts:72`): สั่ง `.orderBy('FILES_ID', 'ASC').addOrderBy('FILES_ID', 'ASC')` ซ้ำกัน
   - `Special(filesId)` (`idtag.repository.ts:156`): ต่อ string SQL ตรงๆ (`FILES_ID = ${filesId}`) แทน parameter binding (เสี่ยง SQL injection หากถูกเปิดใช้งาน)

---

## 9. Recommended Optimization Strategy (แนวทางปรับปรุง)

### 9.1 แนวทางแก้ปัญหาคอขวดที่ 1 (P0: Split-Modify-Merge บน NAS — Read/Parse/Save 6–7 รอบ/หน้า)

แทนที่จะแตกไฟล์ `<tagNo>.pdf` ลง NAS แล้วเปิด-แก้ไข-เซฟซ้ำทีละ Step และนำกลับมารวมใหม่ ให้เปลี่ยนเป็นสถาปัตยกรรม **Single-Pass In-Memory + Local Temp Workspace** ดังนี้:

```mermaid
flowchart TD
    A["Client: CompressionStream('gzip') -> POST /idtag/process-pdf (1 file/req, parallel)"] --> B["Server: Stream gunzip (if .gz) -> Local SSD tmp + Insert IDTAGS_FILES (STATUS=0) + Enqueue"]
    B --> C{"Input PDF > 20MB?"}
    C -- Yes --> D["Step 1: Pre-Compress ด้วย Ghostscript บน Local SSD (100MB -> ~5-10MB)"]
    C -- No --> E["Step 1: ใช้ไฟล์บน Local SSD ตรงๆ"]
    D --> F["Step 2: Read PDF bytes 1 ครั้ง -> pdfjs-dist Single-Pass Extract Text (x, y) -> Save IDTAGS_PAGES & IDTAGS_ORDERS"]
    E --> F
    F --> G["Step 3: Parallel Query Views + AS400 (Promise.all: Images, CN, Label, FirstLot) -> สร้าง Map"]
    G --> H["Step 4: PDFDocument.load() 1 ครั้ง + removePage(0) + Embed Font 1 ครั้ง + Image Cache Map"]
    H --> I["Step 5: วนลูปหน้า 1..N เพียง 1 รอบ -> วาด Image (sharp 500px) + CN + FirstLot + Urgent + Label ใน RAM"]
    I --> J["Step 6: pdfDoc.save({ useObjectStreams: true }) 1 ครั้งลง Local SSD tmp"]
    J --> K["Step 7: Copy/Move ไฟล์ผลลัพธ์สุดท้าย 1 ไฟล์ขึ้น NAS (originalfilename) + ลบ Local tmp"]
    K --> L["Step 8: Bulk Update DB (PAGE_IMG / PAGE_CN / FILE_STATUS=2 / PAGE_NC)"]
```

#### รายละเอียดการเปลี่ยนพฤติกรรม (Implementation Blueprint)
1. **ยกเลิกการแตกไฟล์ย่อยลง NAS และยกเลิก `mergePdfsFast`**
   - ไม่ต้องสร้างไฟล์ `<tagNo>.pdf` แยกทีละหน้าใน `outputDirectory` และไม่ต้องวนอ่านไฟล์ย่อยกลับมารวมใหม่
   - โหลดไฟล์ต้นฉบับด้วย `PDFDocument.load(pdfBytes)` เพียงครั้งเดียว แล้วลบหน้าปกด้วย `pdfDoc.removePage(0)` (ทำให้ `pages[i]` ตรงกับ `PAGE_NUM = i + 1` โดยไม่ต้อง `copyPages` ทีละหน้า)
2. **Pre-fetch & Map ข้อมูล Overlay ทั้งหมดในรอบเดียว**
   - หลัง insert `IDTAGS_PAGES` และ `IDTAGS_ORDERS` เสร็จ ให้ยิง query พร้อมกันด้วย `Promise.all([findAllImage, findAllCn, findAllLabel, findFirstLot])`
   - จัดกลุ่มผลลัพธ์ลง `Map<number, ...>` (key = `PAGE_NUM`) และ `Map<string, ...>` (key = `PAGE_TAG` สำหรับ First Lot) เพื่อ lookup แบบ $O(1)$
3. **Single-Pass Overlay Loop + Resource Caching**
   - `const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica)` เพียง **1 ครั้ง** แล้วส่งผ่าน `opt.fontstyle` ให้ `writeLineBox` ทุกจุด
   - สร้าง `imageCache = new Map<string, PDFImage>()` และ preload/thumbnail เฉพาะ `DWG_IMG` ที่ไม่ซ้ำ (unique list) แบบจำกัด concurrency (เช่น 5–10 รูปพร้อมกัน) เพื่อป้องกันการอ่าน/embed รูปเดิมซ้ำหลายหน้า
   - วนลูป `for (let idx = 0; idx < pages.length - 1; idx++)` **รอบเดียว** (ข้ามหน้าสุดท้ายซึ่งเป็น End Cover Page ปิดท้ายไฟล์) วาดทุก overlay ลง `page` ตามลำดับ: Image + Weight → CN No. + Send To → First Lot → Urgent Watermark → Top/Bottom Label
4. **ทำงานบน Local SSD แล้วค่อยส่งขึ้น NAS ครั้งเดียว**
   - เก็บไฟล์ที่ upload จาก Multer ไว้ที่ local temp (`os.tmpdir()` หรือ local working dir) จนกว่าจะประมวลผล + บีบอัด Ghostscript เสร็จ แล้วค่อยเขียนไฟล์ผลลัพธ์สุดท้าย (`originalfilename`) ขึ้น NAS เพียง **1 ครั้ง** (และลบ local temp ใน `finally`)
5. **ปรับ `PrintedNcService.processNcDetail` ให้ไม่ต้องพึ่งไฟล์ย่อย `<PAGE_TAG>.pdf`**
   - เปลี่ยนจากการเปิด `<PAGE_TAG>.pdf` ทีละไฟล์ มาเป็นโหลดไฟล์รวม `originalfilename` ของ `FILES_ID` นั้นครั้งเดียว → ใช้ `childDoc.copyPages(parentDoc, pageIndices)` ดึงเฉพาะหน้าที่ต้องทำ NC (อ้างอิง `PAGE_NUM - 1`) → วาด `TAGMARK` ลงบนหน้าที่คัดลอกใน RAM → `save()` เป็นไฟล์ลูกครั้งเดียว

#### เปรียบเทียบปริมาณงาน (ตัวอย่างไฟล์ PDF ขนาด 500 หน้า)

| รายการ | ปัจจุบัน (Split-Modify-Merge บน NAS) | หลังปรับ (Single-Pass In-Memory + Local Temp) |
| :--- | :---: | :---: |
| NAS File Read / Write / Stat | ~3,500+ ครั้ง | **2 ครั้ง** (อ่านรูปเฉพาะ unique + เขียนผลลัพธ์สุดท้าย 1 ไฟล์) |
| `PDFDocument.load` + `save` | ~1,500–3,000 รอบ | **1 รอบ** |
| `PDFParse` init / destroy | 500 รอบ | **1 รอบ** (`pdfjs-dist`) |
| `embedFont(Helvetica)` | ~1,000+ รอบ | **1 รอบ** |
| Ghostscript I/O | บน UNC/NAS (ช้า) | บน Local SSD |

---

### 9.2 แนวทางแก้ปัญหาคอขวดที่ 2 (P0: `splitFiles` สร้าง PDF + `PDFParse` ใหม่ทุกหน้าแบบ Sequential)

- **ปัญหาเดิม:** วน `for (i = 1; i < pageCount; i++)` สร้าง `PDFDocument` ใหม่ → `copyPages` → `save()` → `new PDFParse()` → `getText()` → `destroy()` ทีละหน้า
- **แนวทางแก้ไข:**
  1. ใช้ **`pdfjs-dist`** โหลด `Uint8Array` ของไฟล์ PDF ต้นฉบับเพียง **1 ครั้ง** (`getDocument({ data: pdfBytes })`)
  2. วนอ่านข้อความรายหน้าด้วย `page.getTextContent()` โดยไม่ต้องสร้าง/เซฟ PDF ย่อย (สามารถรันแบบ bounded concurrency เช่นทีละ 10–20 หน้าใน memory ได้)
  3. ใช้พิกัด `(x, y)` จาก `item.transform` (`x = transform[4]`, `y = transform[5]`) ดึงข้อความตาม **Bounding Box** ของแต่ละฟิลด์ (`Tag No`, `Drawing No`, `Item`, `Packing`, `Order/Qty`, `Process`) แทนการอ้างอิง `normalizedLines[3]` / `normalizedLines[4]`
  4. ปิด document ด้วย `loadingTask.destroy()` ครั้งเดียวหลังอ่านครบทุกหน้า
- *Prerequisite:* Calibrate พิกัด Bounding Box ของแต่ละฟิลด์จากไฟล์ PDF ตัวอย่างก่อน implement จริง

---

### 9.3 แนวทางแก้ปัญหาคอขวดที่ 3 (P1: Ghostscript ทำงานตรงบน UNC/NAS Share & ไฟล์ต้นทางใหญ่ 100MB)

- **ปัญหาเดิม:**
  1. `compressPdfWithGhostscript` ส่ง `inputPath` และ `compressedPath` ที่อยู่บน UNC/NAS ให้ `gswin64c.exe` อ่าน/เขียนโดยตรง เกิด SMB random I/O ช้ามาก
  2. ไฟล์ต้นทางจาก Client มีขนาดใหญ่ถึง ~100MB (จาก uncompressed streams / duplicate fonts / raw bitmaps) แต่ปัจจุบันรัน Ghostscript เป็น **Step 8 (ตอนท้ายสุด)** ทำให้ทุกขั้นตอนก่อนหน้า (`pdfjs-dist` และ `PDFDocument.load`) ต้องแบกไฟล์ 100MB เข้า RAM ตลอด pipeline
- **แนวทางแก้ไข (Pre-Compress บน Local SSD):**
  1. **ย้าย Ghostscript มาทำเป็น Step แรก (Pre-Compress) บน Local SSD (`os.tmpdir()/idtag-<jobId>/`)** สำหรับไฟล์ที่มีขนาดเกิน threshold (เช่น `> 20MB`, กำหนดผ่าน env เช่น `IDTAG_PRE_COMPRESS_MIN_MB=20`)
     - ไฟล์ 100MB จะหดเหลือ ~5–10MB ตั้งแต่ก่อนเข้า `pdfjs-dist` และ `PDFDocument.load()` (โดย `-sDEVICE=pdfwrite -dPDFSETTINGS=/ebook` ยังคง Text Layer ไว้ครบถ้วน) ช่วยลด RAM และเร่งความเร็วขั้นตอนอ่าน/วาดได้มหาศาล
  2. **ไม่ต้องรัน Ghostscript ซ้ำตอนจบ** เมื่อทำ Pre-Compress แล้ว (หรือไฟล์ต้นทางเล็กอยู่แล้ว) เพราะรูป Drawing ที่แปะเพิ่มถูกย่อด้วย `sharp` (width 500px, mozjpeg quality 82) + แชร์ `PDFImage` cache + บันทึกด้วย `pdfDoc.save({ useObjectStreams: true })` ขนาดไฟล์จึงไม่บวมซ้ำ (รัน Ghostscript สูงสุดแค่ 1 รอบเท่าเดิม)
  3. **Cross-OS Ghostscript Resolver (`resolveGhostscriptCommand`):**
     - แก้การ hardcode `gswin64c.exe` ให้รันได้ทั้ง **Windows, macOS และ Linux/Docker** (รวมถึง `protectedFile()` ใน `file-pdf.helper.ts`) โดยเรียงลำดับการหา binary:
       1. `process.env.GS_BIN_PATH` (ถ้ากำหนดใน `.env`)
       2. `process.platform === 'win32'` → `public/gs/gs10.07.1/bin/gswin64c.exe` (fallback: `gswin64c` ใน `PATH`)
       3. `process.platform === 'darwin' | 'linux'` → ตรวจหา full path ของ `gs` (`/opt/homebrew/bin/gs`, `/usr/local/bin/gs`, `/usr/bin/gs` หรือ `which gs`) ก่อนเรียก `fs.access(..., X_OK)`
     - **Setup:** macOS (`brew install ghostscript`), Linux/Docker (`apt-get install -y ghostscript`), Windows (ใช้ binary เดิมใน `public/gs/`)
  4. **Alternative Faster Engines (Benchmark Option):**
     - หาก benchmark ไฟล์ 100MB จริงแล้วพบว่าไฟล์โตเพราะ uncompressed streams / duplicate objects / fonts (ไม่ได้โตจากรูปภาพ DPI สูง) สามารถพิจารณาเปลี่ยน pre-compress engine เป็น **`mutool clean -ggg -z`** หรือ **`qpdf --object-streams=generate --recompress-flate`** (Cross-OS ทั้งคู่) ซึ่งเร็วกว่า Ghostscript **3–10 เท่า**
  5. คัดลอกไฟล์ผลลัพธ์สุดท้าย (`originalfilename`) จาก Local SSD ขึ้น NAS เพียง **1 ครั้ง** (เขียนเป็น `.tmp` แล้ว `fs.rename` เพื่อความเป็น atomic) และลบ local temp dir ใน `finally`
  - *Prerequisite:* ทดสอบยืนยันว่าหลัง Pre-Compress ด้วย Ghostscript แล้ว พิกัด `(x, y)` ของ Text Layer ใน `pdfjs-dist` ยังตรงกับ Bounding Box ที่ calibrate ไว้ (หากมีการ shift ให้ calibrate พิกัดบนไฟล์หลัง Pre-Compress หรือให้มี fallback)

---

### 9.4 แนวทางแก้ปัญหาคอขวดที่ 4 (P1: ไม่ Cache รูปภาพและ Font ภายใน Job)

- **ปัญหาเดิม:** `writeLineBox` เรียก `embedFont(StandardFonts.Helvetica)` ใหม่ทุกกล่องข้อความ และ `embedImageToPdf` อ่านไฟล์รูปจาก NAS + `embedJpg/embedPng` ใหม่ทุกหน้า แม้หลายหน้าใช้ `DWG_IMG` เดียวกัน
- **แนวทางแก้ไข:**
  1. **Font Cache:** เรียก `const font = await pdfDoc.embedFont(StandardFonts.Helvetica)` **1 ครั้งต่อ `PDFDocument`** แล้วส่ง `fontstyle: font` เข้า `writeLineBox` ทุกจุด
  2. **Image Cache & Deduplication:**
     - Extract รายชื่อ `DWG_IMG` ที่ไม่ซ้ำ (`uniqueImages = [...new Set(imageRows.map(r => r.DWG_IMG).filter(Boolean))]`)
     - Preload + สร้าง thumbnail (`sharp`, width 500px) เฉพาะรูปที่ไม่ซ้ำด้วย bounded concurrency (เช่น 5–8 รูปพร้อมกัน)
     - Embed รูปแต่ละไฟล์เข้า `pdfDoc` **1 ครั้ง** แล้วเก็บไว้ใน `Map<string, PDFImage>` เมื่อหลายหน้าใช้รูปเดียวกันให้ reuse `PDFImage` เดิม (ช่วยลดทั้งเวลา CPU/I/O และลดขนาดไฟล์ PDF ก่อนบีบอัดเพราะไม่เก็บ image object ซ้ำใน PDF)

---

### 9.5 แนวทางแก้ปัญหาคอขวดที่ 5 (P1: Excessive File Logging & `fs.stat` ต่อหน้า)

- **ปัญหาเดิม:** Step 7 วน `await fs.stat()` + `await writeLog()` ทีละหน้าก่อน merge และ Step 4–6 เรียก `await writeLog()` (append ไฟล์ลง disk) ทีละหน้าแบบ sequential
- **แนวทางแก้ไข:**
  1. ตัดลูป `fs.stat` รายหน้าออกทั้งหมด (ไม่จำเป็นอีกต่อไปเมื่อเลิกแตกไฟล์ย่อย)
  2. ใช้ **In-Memory Log Buffer** (`string[]`) ต่อ job เก็บ log summary รายขั้นตอน (เช่น `Put images: 120/120 pages in 340 ms`, `Put CN: 18 pages in 25 ms`, และเก็บรายละเอียดเฉพาะรายการที่ error)
  3. Flush log ลงไฟล์เพียง **1 ครั้ง** ตอนจบ job (หรือตอน error ใน `catch/finally`) ลด disk/NAS syscall จากหลักพันครั้งเหลือ 1 ครั้ง

---

### 9.6 แนวทางแก้ปัญหาคอขวดที่ 6 (P2: Database N+1 Updates & Unfiltered AS400 Loop)

- **ปัญหาเดิม:**
  - `putImages` เรียก `updatePages([1 row])` ทีละหน้าใน loop
  - `IdTagRepository.updatePages` ทำ `Promise.all(pagesData.map(p => this.manager.update(...)))` = ยิง N SQL UPDATE แยกกัน
  - `putFirstLot` ดึง `R027MP1` ทั้งหมดของ `bmdate` แล้วลองเปิดไฟล์ทุก tag บน disk (เกิด `ENOENT` จำนวนมาก)
- **แนวทางแก้ไข:**
  1. **Bulk SQL Update ใน `IdTagRepository`:** เพิ่ม method `bulkUpdatePagesByPageNums(filesId, pageNums, patch)` ใช้ `QueryBuilder`:
     ```sql
     UPDATE WORKLOAD.IDTAGS_PAGES
     SET PAGE_IMG = :val
     WHERE FILES_ID = :filesId AND PAGE_NUM IN (:...chunk)
     ```
     โดยแบ่ง `chunk` ละ **500–999** รายการเพื่อไม่เกิน Oracle `IN` clause limit (1,000)
  2. **Batch Status Update หลังจบลูปวาด:** เก็บ `imgUpdatedPages: number[]` และ `cnUpdatedPages: number[]` ระหว่างลูป แล้วค่อยยิง bulk update ทีเดียว (พร้อมแก้ bug `PAGE_CN = '1'` และ `await` ใน `allowPrint` / `updatePrintFileStatus`)
  3. **Filter First Lot ใน Memory:** สร้าง `Map<string, string>` (`R27M11 -> R27M09`) แล้ว lookup ด้วย `page.tagNo` ที่มีในไฟล์นี้โดยตรง (ไม่ต้องลองเปิดไฟล์ที่ไม่มีใน PDF นี้)

---

### 9.7 แนวทางแก้ปัญหาคอขวดที่ 7 (P2: Upload ไฟล์ใหญ่ 100MB ช้า + Read/`PDFDocument.load` ซ้ำตอน Upload)

- **ปัญหาเดิม:**
  1. ไฟล์ PDF ต้นทางบางไฟล์ใหญ่ถึง ~100MB ทำให้ upload ผ่าน HTTP ช้าและเสี่ยง timeout (โดยเฉพาะเมื่อส่งหลายไฟล์รวมใน 1 request `files[]`)
  2. `POST /idtag/process-pdf` อ่านไฟล์ทั้งหมด + `PDFDocument.load()` เพื่อนับ `pageCount` แล้วทิ้ง จากนั้น `runPdfProcessJob` ก็อ่านและ load ซ้ำอีกรอบ
- **แนวทางแก้ไข:**
  1. **Client-Side Gzip Compression ก่อน Upload (`CompressionStream('gzip')`):**
     - ฝั่ง Frontend ใช้ Built-in Web API `CompressionStream('gzip')` บีบไฟล์ `.pdf` เป็น `.pdf.gz` ใน RAM ก่อนส่ง (ใช้เวลา ~0.5 วิ สำหรับ 100MB และลดขนาดไฟล์ uncompressed PDF ได้ ~5–10 เท่า)
     - ฝั่ง NestJS API รองรับไฟล์ที่ส่งมาเป็น `.gz` (หรือ header/field ระบุ `compressed=gzip`) โดย stream แตกด้วย `zlib.createGunzip()` ลง Local SSD temp (backward-compatible กับไฟล์ `.pdf` ปกติที่ไม่ได้บีบอัด)
  2. **Parallel Per-File Upload:** ปรับ Frontend ให้ยิง upload แบบ **1 ไฟล์ต่อ 1 request (ขนาน 2–3 requests)** แทนการอัดหลายไฟล์ 100MB ใน request เดียว
  3. **ตัด `PDFDocument.load()` ออกจาก HTTP Upload Handler:**
     - ใน `processPdfDocument`: รับไฟล์ (และ gunzip ลง local working dir) → Insert `IDTAGS_FILES` (`FILE_STATUS = 0`, `FILE_TOTALPAGE = 0`) → Enqueue job แล้วคืน HTTP response ทันที
     - ใน Background job: อัปเดต `FILE_TOTALPAGE = pageCount - 1` พร้อมตอน `saveTagsData` หลังโหลด PDF ครั้งแรก

---

### 9.8 แนวทางแก้ปัญหาคอขวดที่ 8 (P2: CPU-Bound บน Main Event Loop & Architecture Decision)

- **ปัญหาเดิม:** `pdf-lib`, `pdfjs-dist` และงานประมวลผลไฟล์รันบน main thread ของ NestJS พร้อมกัน 3–5 jobs ทำให้บล็อก event loop กระทบ API อื่น และ `pdfJobStatusMap` เก็บใน RAM โดยไม่มีการล้างออก
- **แนวทางแก้ไข:**
  1. **Offload CPU-Bound Work:** ย้ายงานหนัก (PDF text extraction + PDF overlay + save + Ghostscript) ไปรันใน **Node.js `worker_threads` pool** หรือ **BullMQ Worker** (โปรเจกต์ติดตั้ง `bullmq ^5.73.0` ไว้แล้ว) เพื่อแยก event loop ออกจาก HTTP API และรองรับ retry/persistent status
  2. **จำกัดอายุ `pdfJobStatusMap`:** หากยังใช้ in-memory map ชั่วคราวใน Phase 1–2 ให้เพิ่ม TTL cleanup (เช่น ลบ job ที่จบแล้วเกิน 1–2 ชม.) หรือใช้ DB `IDTAGS_FILES.FILE_STATUS` / Redis (BullMQ) เป็น source of truth แทน
  3. **Architecture Decision (ไม่แยกเป็น Golang Service ในระยะนี้):**
     - **เหตุผล:** คอขวดหลัก 80%+ มาจาก NAS I/O ซ้ำซ้อนและ Ghostscript ไม่ใช่ภาษา Node.js; `sharp` (`libvips` C++) และ `pdfjs-dist` บน Node.js มีความพร้อมและความแม่นยำดีกว่า pure-Go PDF/image libs (Go ต้องใช้ CGO/MuPDF หรือ paid `unipdf` และ Ghostscript ใช้เวลาเท่ากันไม่ว่าจะเรียกจากภาษาใด)
     - **เกณฑ์ทบทวน:** พิจารณาแยก Native/Go worker เฉพาะเมื่อทำ Phase 1–3 แล้ว benchmark พบว่าโหลดพร้อมกันสูงมาก (20–50+ ไฟล์ใหญ่พร้อมกัน) จน Node.js worker กิน RAM เกินเกณฑ์ หรือต้องการแทนที่ Ghostscript ด้วย native PDF engine

---

### 9.9 แนวทางจัดการไฟล์ข้อมูลซ้ำ (`subcon` vs `vpc` — Delta Deduplication)

- **ปัญหา:** ไฟล์ `vpc` มักมีหน้าซ้ำกับ `subcon` ใน schedule เดียวกันจำนวนมาก (เช่น `subcon` 4,000 แผ่น, `vpc` 4,020 แผ่น โดย 4,000 แผ่นแรกซ้ำกัน 100%)
- **แนวทางแก้ไข (แบบ A: Delta Only — ตัดหน้าซ้ำออก เหลือเฉพาะหน้าใหม่ + End Cover Page):**
  1. **Queue Priority (Deadlock-Free):** ใน `PrintedService` จัดลำดับให้ job ที่เป็น `subcon` (`/subcon/i`) ของ schedule เดียวกันรันเสร็จก่อน `vpc` (`/vpc/i`) เสมอ (หากอัปโหลดพร้อมกัน `vpc` จะรออยู่ในคิวจนกว่า `subcon` จะจบโดยไม่กิน worker slot)
  2. **Schedule Tag Lookup:** ก่อนแกะไฟล์ `vpc` ให้ query `DISTINCT PAGE_TAG` ของไฟล์ใน schedule เดียวกัน (`SCHDNUMBER`, `SCHDCHAR`, `SCHDP`, `FILE_STATUS IN (2, 3)`) มาสร้าง `Set<string>` (`findExistingTagsBySchedule`)
  3. **Fast Duplicate Skip:** ใน `extractPagesFromPdfBuffer()` อ่านเฉพาะ `tagNo` บรรทัดบนสุดก่อน หากพบใน `existingTags` ให้ข้ามทันทีโดยไม่ต้องรัน regex และ renumber หน้าที่เหลือใหม่เป็น `PAGE_NUM = 1..K`
  4. **Delta PDF Output:** สร้าง `PDFDocument.create()` และ `copyPages()` เฉพาะหน้าที่ไม่ซ้ำ (`sourcePdfPageIndex`) + หน้า End Cover Page ท้ายไฟล์ → วาด Overlay และ save เฉพาะหน้าใหม่ (เช่น 20 แผ่น + 1 หน้าปิดท้าย = 21 แผ่น แทน 4,021 แผ่น)

---

### 9.10 แผนการดำเนินการแบ่งตาม Phase (Rollout Plan)

| Phase | Scope | ผลลัพธ์ที่คาดหวัง |
| :--- | :--- | :--- |
| **Phase 1 (Core Refactor)** | แก้คอขวด #1, #2, #3, #4, #7: Client Gzip Upload + Server `gunzip` + Pre-Compress ด้วย Ghostscript บน Local SSD (>20MB) + Single-Pass In-Memory (`pdf-lib` + `removePage(0)`) + Coordinate-Based Extraction (`pdfjs-dist`) + Font/Image Cache + ตัดการ load PDF ซ้ำตอน upload | ลดเวลา upload **5–10 เท่า**, ลดเวลาประมวลผลต่อไฟล์ **~70–85%**, ลด RAM และลด NAS I/O ลงกว่า 99% |
| **Phase 2 (DB, Log & Bug Fixes)** | แก้คอขวด #5, #6 + Bug Fixes: Bulk SQL `updatePages` (chunked), In-memory log buffer, First Lot `Map` lookup, ปรับ `processNcDetail` ให้อ่านจากไฟล์รวม, แก้ bug `allowPrint` (`pageCount` + `await`), `updatePrintFileStatus` (`await`), `PAGE_CN = '1'` | ลด DB round-trip และ disk syscall ลงอย่างมีนัยสำคัญ + ปิด bug เดิมทั้งหมด |
| **Phase 3 (Isolation & Scale)** | แก้คอขวด #8: แยก CPU-bound pipeline ไป `worker_threads` หรือ `BullMQ` worker + persistent job status / TTL cleanup | ไม่บล็อก NestJS HTTP API รองรับโหลดอัปโหลดพร้อมกันหลายไฟล์ได้อย่างเสถียร |
