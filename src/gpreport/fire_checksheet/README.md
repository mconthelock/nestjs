# Fire Checksheet API

โมดูลนี้ทำ CRUD ของ 7 ตารางใน schema `GPREPORT` ผ่าน connection `mitsuConnection`
ใช้ TypeORM Repository และ BaseRepository ของโปรเจกต์ ไม่มี Raw SQL
แยก Controller, Service, Repository และ DTO ตามตาราง ภายใต้ `FireChecksheetModule`
ไฟล์ `fire-checksheet.utils.ts` ใช้ร่วมกันเฉพาะการตรวจข้อมูล แปลงวันที่ และจัดการ error

## ขอบเขตการทำงาน

- รองรับค้นหาแบบค่าตรงกัน อ่านหนึ่งรายการ เพิ่ม แก้ไขเฉพาะฟิลด์ที่ส่งมา และลบหนึ่งรายการ
- ผู้เรียกส่งรหัสทุกตัวเอง ไม่มี sequence, MAX+1 หรือสร้างเลขฟอร์ม/เลขรายการอัตโนมัติ
- ไม่ submit webform ไม่อ่าน Excel ไม่สร้าง snapshot รายการให้อัตโนมัติ และไม่มี batch endpoint
- ไม่แก้โครงสร้างฐานข้อมูลหรือรัน migration
- Primary Key เปลี่ยนผ่าน PATCH ไม่ได้ ฟิลด์นอก DTO จะถูกตัดออก
- ใช้ FK/unique/check constraints ที่มีอยู่ในฐานข้อมูลเป็นตัวบังคับขั้นสุดท้าย
- ไม่มี cascade delete ต้องลบข้อมูลลูกที่อ้างอิงอยู่ก่อนลบหรือเปลี่ยนค่าที่เป็น parent key
- แต่ละคำขอเขียนเพียงหนึ่งตาราง Repository ใช้ transaction manager จาก BaseRepository
  เมื่อมี outer transaction อยู่แล้วจะใช้ context เดิม ไม่มีการเปิด transaction แยกเพิ่ม
- การอ่านก่อน PATCH ใช้ตรวจค่ารวมกับค่าปัจจุบัน หากมีคำขอชนกัน constraints ของฐานข้อมูล
  ยังเป็นตัวบังคับความถูกต้องขั้นสุดท้าย ไม่มีการเพิ่ม lock หรือ retry loop

## วิธีเรียก HTTP

`{{BASE_URL}}` คือ URL หลักของ API รวม prefix ตามการ deploy
ส่ง `Content-Type: application/json` สำหรับ POST/PATCH
โมดูลนี้ไม่มี authentication guard เพิ่มเอง ใช้สิทธิ์เข้าถึงตามระบบหลักที่เรียกใช้งาน

ทุกเส้นทางเริ่มด้วย `{{BASE_URL}}/fire_checksheet`

| ตาราง | เส้นทาง | Primary Key ตามลำดับใน path |
| --- | --- | --- |
| FIRE_CS_TYPE_MST | /types | TYPE_ID |
| FIRE_CS_ITEM_MST | /items | ITEM_ID, TYPE_ID |
| FIRE_CS_COLUMN_MAP_MST | /column-maps | TYPE_ID, EXCEL_COLUMN |
| FIRE_CS_FORM_HEAD | /form-heads | NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO |
| FIRE_CS_FORM_DETAIL | /form-details | NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, DID |
| FIRE_CS_FORM_ITEM | /form-items | NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ITEM_ID |
| FIRE_CS_FORM_RESULT | /form-results | NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, DID, ITEM_ID |

แต่ละเส้นทางรองรับ:

| เมธอด | รูปแบบ | การทำงาน |
| --- | --- | --- |
| GET | /เส้นทาง | ค้นหาและแบ่งหน้า |
| GET | /เส้นทาง/:key1/:key2/... | อ่านหนึ่งรายการ ต้องส่ง key ครบ |
| POST | /เส้นทาง | เพิ่มข้อมูล |
| PATCH | /เส้นทาง/:key1/:key2/... | แก้ไขฟิลด์ที่อนุญาต ต้องส่ง key ครบ |
| DELETE | /เส้นทาง/:key1/:key2/... | ลบหนึ่งรายการถาวร ต้องส่ง key ครบ |

ให้ URL-encode ค่าข้อความแต่ละส่วนของ path โดยเฉพาะค่าที่มีช่องว่างหรืออักขระพิเศษ

## ชนิดข้อมูลและการตรวจข้อมูล

- NUMBER ที่ไม่ได้ระบุ precision/scale รับตัวเลข JSON ที่เป็น finite number
  โดยไม่บังคับให้เป็นจำนวนเต็มเพิ่มเติมนอกเหนือจาก DDL
- NUMBER(3) รับจำนวนเต็ม -999..999 และ NUMBER(6) รับจำนวนเต็ม -999999..999999
  ยกเว้น DID/ROUND_NO ของ FORM_DETAIL ต้องเป็นจำนวนเต็ม 1..999999 ตาม CHECK
- รหัส NUMBER มีข้อจำกัดความแม่นยำของ JavaScript number เช่นเดียวกับ entity เดิม
  ควรใช้รหัสที่แทนค่าได้อย่างแม่นยำในระบบ และไม่ส่งรหัสขนาดใหญ่เกินขอบเขตดังกล่าว
- path/query และฟิลด์ NUMBER รับข้อความตัวเลขที่แปลงเป็น finite number ได้ด้วย
  ไม่แปลงข้อความว่างหรือช่องว่างเป็นศูนย์
- ความยาวข้อความตรวจทั้งจำนวนตัวอักษรและ UTF-8 bytes ตามความยาวคอลัมน์
- ฟิลด์ข้อความที่บังคับกรอกห้ามเป็นข้อความว่าง ไม่ trim หรือเปลี่ยนตัวพิมพ์เล็ก/ใหญ่
- CYEAR/CYEAR2 เป็น CHAR จะเติมช่องว่างท้ายให้ครบ 2/4 ไบต์ก่อนใช้เป็น key หรือ filter
  เพื่อให้การเปรียบเทียบตรงกับ Oracle ค่า response อาจมีช่องว่างท้ายตามการจัดเก็บ
- ฟิลด์ VARCHAR2 ที่รับ null ได้จะแปลงข้อความว่างเป็น null ตามพฤติกรรม Oracle
- วันที่รับ string รูปแบบ ISO 8601 ที่ถูกต้อง และแปลงเป็น Date ก่อนส่งให้ TypeORM
  DATE ของ Oracle ไม่เก็บ timezone ให้ใช้มาตรฐาน timezone เดียวกับระบบหลัก
- Service ตรวจและคัดเฉพาะฟิลด์ DTO ด้วย การเรียกตรงจาก Service อื่นจึงยังผ่าน validation
  และรับ Date object ที่ถูกต้องได้ โดยแปลงเป็น ISO string ก่อนตรวจ
- PATCH ไม่ส่งฟิลด์ใดจะคงค่าเดิม ส่ง null เพื่อล้างได้เฉพาะฟิลด์ nullable
  ฟิลด์ NOT NULL ไม่รับ null หากไม่มีฟิลด์แก้ไขจะคืน 400
- REQUIRED_FLAG/STATUS ของ COLUMN_MAP_MST มีค่าเริ่มต้น '1' จากฐานข้อมูลเมื่อ POST ไม่ส่งมา
  การ PATCH ไม่ส่งฟิลด์เหล่านี้จะไม่เปลี่ยนค่าเดิมและไม่รีเซ็ตเป็น '1'

## การค้นหา

ทุกฟิลด์ของตารางใช้เป็น query filter ได้แบบ optional และรวมเงื่อนไขด้วย AND
เปรียบเทียบค่าตรงกัน ไม่ค้นหาแบบ substring ไม่รองรับการค้นหา IS NULL ผ่าน query
ค่า null ที่ส่งจาก Service โดยตรงเป็น search filter จะถูกปฏิเสธ
`page` เริ่มต้น 1, `limit` เริ่มต้น 20 โดย page >= 1 และ limit อยู่ในช่วง 1..100
เรียงตาม Primary Key ทุกคอลัมน์จากน้อยไปมาก

```text
GET {{BASE_URL}}/fire_checksheet/types?STATUS=1&page=1&limit=20
GET {{BASE_URL}}/fire_checksheet/items?TYPE_ID=1&VALUE_TYPE=CHOICE
GET {{BASE_URL}}/fire_checksheet/form-heads?TYPE_ID=1&FMONTH=11&FYEAR=2026
```

ตัวอย่างผลลัพธ์เมื่อไม่พบข้อมูล:

```json
{ "data": [], "total": 0, "page": 1, "limit": 20, "totalPages": 0 }
```

เมื่อพบข้อมูล data เป็น array ของ entity, total เป็นจำนวนทั้งหมดตาม filter
และ totalPages เป็นจำนวนหน้าทั้งหมด GET หนึ่งรายการคืน entity หรือ HTTP 404

## กฎตาม constraint ของแต่ละตาราง

- TYPE_MST: TYPE_CODE ต้องไม่ซ้ำ
- ITEM_MST: TYPE_ID ต้องอ้างถึง TYPE_MST และ (TYPE_ID, ITEM_CODE) ต้องไม่ซ้ำ
  รวมถึง unique (ITEM_ID, TYPE_ID, VALUE_TYPE)
- COLUMN_MAP_MST: EXCEL_COLUMN ต้องเป็นตัวพิมพ์ใหญ่ A ถึง XFD ตาม CHECK ของ DDL
  REQUIRED_FLAG/STATUS ต้องเป็น '0' หรือ '1'
  ต้องเลือก ITEM_ID หรือ TARGET_FIELD เพียงอย่างเดียว เมื่อแก้ไขจะตรวจค่าที่รวมกับแถวเดิม
  TYPE_ID และคู่ (ITEM_ID, TYPE_ID) ถ้ามี ต้องอ้างถึง master ที่ถูกต้อง
  TARGET_FIELD รับรหัสข้อความตามความยาว DDL ไม่จำกัดเพิ่มเฉพาะตัวอย่าง INSPECTED_AT/INSPECTOR_NAME
- FORM_HEAD: FMONTH ต้องเป็น '01'..'12', FYEAR ต้องเป็นตัวเลข 4 หลัก
  TYPE_ID ต้องมีอยู่ และ (TYPE_ID, FMONTH, FYEAR) ต้องไม่ซ้ำ
- FORM_ITEM: ต้องมี HEAD เดิม เป็นข้อมูลรายการของฟอร์มที่ผู้เรียกส่งมาเอง
  ไม่มี FK ไป ITEM_MST ใน DDL จึงไม่ได้เพิ่มกฎบังคับว่าต้องมีรายการ master
  unique key รวม VALUE_TYPE ใช้รองรับการอ้างอิงจาก RESULT
- FORM_DETAIL: ต้องมี HEAD เดิม และต้องมี INSPECTOR_CODE หรือ INSPECTOR_NAME อย่างน้อยหนึ่งค่า
  DID และ ROUND_NO ต้องมากกว่า 0 และไม่เกิน NUMBER(6)
- FORM_RESULT: ต้องมี DETAIL, FORM_ITEM และ HEAD ที่ key ตรงกัน
  TYPE_ID ต้องตรงกับ HEAD และ VALUE_TYPE ต้องตรงกับ FORM_ITEM ตาม composite FK
  TEXT/CHOICE ต้องมีเฉพาะ VALUE_TEXT, NUMBER ต้องมีเฉพาะ VALUE_NUMBER,
  DATE ต้องมีเฉพาะ VALUE_DATE โดยช่องค่าอีกสองชนิดต้องเป็น null/ไม่ส่ง
  ค่า 0 ถือว่าเป็น VALUE_NUMBER ที่มีค่า
  หาก PATCH เปลี่ยน VALUE_TYPE ต้องล้างค่าชนิดเดิมและส่งค่าชนิดใหม่ให้ครบในคำขอเดียวกัน
- STATUS ของ TYPE_MST/ITEM_MST บังคับเพียง CHAR(1) NOT NULL ตาม DDL
  ไม่ได้เพิ่มข้อจำกัดว่าต้องเป็น '0'/'1' ซึ่งมี CHECK เฉพาะ COLUMN_MAP_MST

## FIRE_CS_TYPE_MST

ไฟล์หลัก: `fire-cs-type-mst.controller.ts`, `fire-cs-type-mst.service.ts`, `fire-cs-type-mst.repository.ts`
DTO: `create-fire-cs-type-mst.dto.ts`, `update-fire-cs-type-mst.dto.ts`, `search-fire-cs-type-mst.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| TYPE_ID | NUMBER | ใช่ | ไม่ได้ |
| TYPE_CODE | VARCHAR2(30) | ใช่ | ได้ |
| TYPE_NAME | VARCHAR2(100) | ใช่ | ได้ |
| STATUS | CHAR(1) | ใช่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/types
```

```json
{
  "TYPE_ID": 1,
  "TYPE_CODE": "FIRE",
  "TYPE_NAME": "แบบตรวจอุปกรณ์ดับเพลิง",
  "STATUS": "1"
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/types/1
```

## FIRE_CS_ITEM_MST

ไฟล์หลัก: `fire-cs-item-mst.controller.ts`, `fire-cs-item-mst.service.ts`, `fire-cs-item-mst.repository.ts`
DTO: `create-fire-cs-item-mst.dto.ts`, `update-fire-cs-item-mst.dto.ts`, `search-fire-cs-item-mst.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| ITEM_ID | NUMBER | ใช่ | ไม่ได้ |
| TYPE_ID | NUMBER | ใช่ | ไม่ได้ |
| ITEM_CODE | VARCHAR2(100) | ใช่ | ได้ |
| ITEM_NAME | VARCHAR2(200) | ใช่ | ได้ |
| GROUP_CODE | VARCHAR2(100) | ไม่ | ได้ |
| VALUE_TYPE | VARCHAR2(10) | ใช่ | ได้ |
| DISPLAY_ORDER | NUMBER | ใช่ | ได้ |
| STATUS | CHAR(1) | ใช่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/items
```

```json
{
  "ITEM_ID": 1,
  "TYPE_ID": 1,
  "ITEM_CODE": "GAGE",
  "ITEM_NAME": "แรงดัน",
  "GROUP_CODE": null,
  "VALUE_TYPE": "CHOICE",
  "DISPLAY_ORDER": 1,
  "STATUS": "1"
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/items/1/1
```

## FIRE_CS_COLUMN_MAP_MST

ไฟล์หลัก: `fire-cs-column-map-mst.controller.ts`, `fire-cs-column-map-mst.service.ts`, `fire-cs-column-map-mst.repository.ts`
DTO: `create-fire-cs-column-map-mst.dto.ts`, `update-fire-cs-column-map-mst.dto.ts`, `search-fire-cs-column-map-mst.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| TYPE_ID | NUMBER | ใช่ | ไม่ได้ |
| EXCEL_COLUMN | VARCHAR2(3); ตามรูปแบบใน CHECK | ใช่ | ไม่ได้ |
| EXPECTED_HEADER | VARCHAR2(500) | ใช่ | ได้ |
| ITEM_ID | NUMBER | ไม่ | ได้ |
| TARGET_FIELD | VARCHAR2(30) | ไม่ | ได้ |
| REQUIRED_FLAG | CHAR(1); '0', '1'; default '1' | ไม่ ต้องใช้ค่า default | ได้ |
| STATUS | CHAR(1); '0', '1'; default '1' | ไม่ ต้องใช้ค่า default | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/column-maps
```

```json
{
  "TYPE_ID": 1,
  "EXCEL_COLUMN": "J",
  "EXPECTED_HEADER": "แรงดัน",
  "ITEM_ID": 1,
  "TARGET_FIELD": null,
  "REQUIRED_FLAG": "1",
  "STATUS": "1"
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/column-maps/1/J
```

## FIRE_CS_FORM_HEAD

ไฟล์หลัก: `fire-cs-form-head.controller.ts`, `fire-cs-form-head.service.ts`, `fire-cs-form-head.repository.ts`
DTO: `create-fire-cs-form-head.dto.ts`, `update-fire-cs-form-head.dto.ts`, `search-fire-cs-form-head.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| NFRMNO | NUMBER(3) | ใช่ | ไม่ได้ |
| VORGNO | VARCHAR2(6) | ใช่ | ไม่ได้ |
| CYEAR | CHAR(2) | ใช่ | ไม่ได้ |
| CYEAR2 | CHAR(4) | ใช่ | ไม่ได้ |
| NRUNNO | NUMBER(6) | ใช่ | ไม่ได้ |
| TYPE_ID | NUMBER | ใช่ | ได้ |
| FMONTH | VARCHAR2(2); '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12' | ใช่ | ได้ |
| FYEAR | VARCHAR2(4); ตามรูปแบบใน CHECK | ใช่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/form-heads
```

```json
{
  "NFRMNO": 1,
  "VORGNO": "000001",
  "CYEAR": "26",
  "CYEAR2": "2026",
  "NRUNNO": 1,
  "TYPE_ID": 1,
  "FMONTH": "11",
  "FYEAR": "2026"
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/form-heads/1/000001/26/2026/1
```

## FIRE_CS_FORM_DETAIL

ไฟล์หลัก: `fire-cs-form-detail.controller.ts`, `fire-cs-form-detail.service.ts`, `fire-cs-form-detail.repository.ts`
DTO: `create-fire-cs-form-detail.dto.ts`, `update-fire-cs-form-detail.dto.ts`, `search-fire-cs-form-detail.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| NFRMNO | NUMBER(3) | ใช่ | ไม่ได้ |
| VORGNO | VARCHAR2(6) | ใช่ | ไม่ได้ |
| CYEAR | CHAR(2) | ใช่ | ไม่ได้ |
| CYEAR2 | CHAR(4) | ใช่ | ไม่ได้ |
| NRUNNO | NUMBER(6) | ใช่ | ไม่ได้ |
| DID | NUMBER(6) | ใช่ | ไม่ได้ |
| INSPECTOR_CODE | VARCHAR2(30) | ไม่ | ได้ |
| INSPECTOR_NAME | VARCHAR2(100) | ไม่ | ได้ |
| INSPECTED_AT | DATE / ISO 8601 | ใช่ | ได้ |
| ROLE_CODE | VARCHAR2(100) | ใช่ | ได้ |
| ROUND_NO | NUMBER(6) | ใช่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/form-details
```

```json
{
  "NFRMNO": 1,
  "VORGNO": "000001",
  "CYEAR": "26",
  "CYEAR2": "2026",
  "NRUNNO": 1,
  "DID": 1,
  "INSPECTOR_CODE": "EMP001",
  "INSPECTOR_NAME": null,
  "INSPECTED_AT": "2026-11-19T08:00:00+07:00",
  "ROLE_CODE": "CHECKER",
  "ROUND_NO": 1
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/form-details/1/000001/26/2026/1/1
```

## FIRE_CS_FORM_ITEM

ไฟล์หลัก: `fire-cs-form-item.controller.ts`, `fire-cs-form-item.service.ts`, `fire-cs-form-item.repository.ts`
DTO: `create-fire-cs-form-item.dto.ts`, `update-fire-cs-form-item.dto.ts`, `search-fire-cs-form-item.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| NFRMNO | NUMBER(3) | ใช่ | ไม่ได้ |
| VORGNO | VARCHAR2(6) | ใช่ | ไม่ได้ |
| CYEAR | CHAR(2) | ใช่ | ไม่ได้ |
| CYEAR2 | CHAR(4) | ใช่ | ไม่ได้ |
| NRUNNO | NUMBER(6) | ใช่ | ไม่ได้ |
| ITEM_ID | NUMBER | ใช่ | ไม่ได้ |
| ITEM_NAME | VARCHAR2(200) | ใช่ | ได้ |
| GROUP_CODE | VARCHAR2(100) | ไม่ | ได้ |
| VALUE_TYPE | VARCHAR2(10) | ใช่ | ได้ |
| UNIT | VARCHAR2(50) | ไม่ | ได้ |
| DISPLAY_ORDER | NUMBER | ใช่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/form-items
```

```json
{
  "NFRMNO": 1,
  "VORGNO": "000001",
  "CYEAR": "26",
  "CYEAR2": "2026",
  "NRUNNO": 1,
  "ITEM_ID": 1,
  "ITEM_NAME": "แรงดัน",
  "GROUP_CODE": null,
  "VALUE_TYPE": "CHOICE",
  "UNIT": null,
  "DISPLAY_ORDER": 1
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/form-items/1/000001/26/2026/1/1
```

## FIRE_CS_FORM_RESULT

ไฟล์หลัก: `fire-cs-form-result.controller.ts`, `fire-cs-form-result.service.ts`, `fire-cs-form-result.repository.ts`
DTO: `create-fire-cs-form-result.dto.ts`, `update-fire-cs-form-result.dto.ts`, `search-fire-cs-form-result.dto.ts`
โดย DTO ของ key อยู่ใน `dto/fire-checksheet-key.dto.ts`

| ฟิลด์ | ชนิด / ข้อจำกัด | บังคับเมื่อ POST | แก้ไขผ่าน PATCH |
| --- | --- | --- | --- |
| NFRMNO | NUMBER(3) | ใช่ | ไม่ได้ |
| VORGNO | VARCHAR2(6) | ใช่ | ไม่ได้ |
| CYEAR | CHAR(2) | ใช่ | ไม่ได้ |
| CYEAR2 | CHAR(4) | ใช่ | ไม่ได้ |
| NRUNNO | NUMBER(6) | ใช่ | ไม่ได้ |
| DID | NUMBER(6) | ใช่ | ไม่ได้ |
| ITEM_ID | NUMBER | ใช่ | ไม่ได้ |
| TYPE_ID | NUMBER | ใช่ | ได้ |
| VALUE_TYPE | VARCHAR2(10); 'TEXT', 'CHOICE', 'NUMBER', 'DATE' | ใช่ | ได้ |
| VALUE_TEXT | VARCHAR2(1000) | ไม่ | ได้ |
| VALUE_NUMBER | NUMBER | ไม่ | ได้ |
| VALUE_DATE | DATE / ISO 8601 | ไม่ | ได้ |
| REMARK | VARCHAR2(1000) | ไม่ | ได้ |

```text
POST {{BASE_URL}}/fire_checksheet/form-results
```

```json
{
  "NFRMNO": 1,
  "VORGNO": "000001",
  "CYEAR": "26",
  "CYEAR2": "2026",
  "NRUNNO": 1,
  "DID": 1,
  "ITEM_ID": 1,
  "TYPE_ID": 1,
  "VALUE_TYPE": "CHOICE",
  "VALUE_TEXT": "OK",
  "VALUE_NUMBER": null,
  "VALUE_DATE": null,
  "REMARK": null
}
```

เมื่อสำเร็จคืน HTTP 201 พร้อม entity ที่บันทึก
อ่าน/แก้ไข/ลบรายการตัวอย่างด้วย path เดียวกัน โดยเปลี่ยน HTTP method:

```text
GET {{BASE_URL}}/fire_checksheet/form-results/1/000001/26/2026/1/1/1
```

## ตัวอย่าง PATCH และ DELETE

```text
PATCH {{BASE_URL}}/fire_checksheet/column-maps/1/J
```

```json
{ "ITEM_ID": null, "TARGET_FIELD": "INSPECTOR_NAME" }
```

```text
PATCH {{BASE_URL}}/fire_checksheet/form-results/1/000001/26/2026/1/1/1
```

```json
{ "VALUE_TEXT": "NG", "REMARK": "ตรวจพบความผิดปกติ" }
```

PATCH สำเร็จคืน HTTP 200 พร้อม entity หลังแก้ไข
การเปลี่ยนชนิด VALUE_TYPE ต้องสอดคล้องกับ FORM_ITEM ที่อ้างอิงอยู่ด้วย
ฐานข้อมูลจะไม่ยอมให้เปลี่ยนไปเป็นชนิดที่ไม่ตรงกับ FK

```text
DELETE {{BASE_URL}}/fire_checksheet/form-results/1/000001/26/2026/1/1/1
```

```json
{
  "message": "FIRE_CS_FORM_RESULT_DELETED",
  "NFRMNO": 1,
  "VORGNO": "000001",
  "CYEAR": "26",
  "CYEAR2": "2026",
  "NRUNNO": 1,
  "DID": 1,
  "ITEM_ID": 1
}
```

DELETE ของตารางอื่นคืน message ตามชื่อตารางและ key ทุกฟิลด์ในรูปแบบเดียวกัน
ตัวอย่างทั้งหมดเป็นตัวอย่าง contract ไม่ใช่ผลลัพธ์จากฐานข้อมูลจริง

## Response และข้อผิดพลาด

คงรูปแบบ API ของโมดูล Fire เดิม: อ่าน/เพิ่ม/แก้ไขคืน entity, ค้นหาคืนข้อมูลแบ่งหน้า,
ลบคืนข้อความยืนยันพร้อม key ไม่ห่อผลลัพธ์เป็นสถานะสำเร็จเมื่อเกิด error

| HTTP | ข้อความ / กรณี | ความหมาย |
| --- | --- | --- |
| 400 | ข้อความ validation / INVALID_FIRE_CHECKSHEET_INPUT | input ไม่ถูกต้องหรือ key ไม่ครบ |
| 400 | NO_FIELDS_TO_UPDATE | ไม่มีฟิลด์ที่อนุญาตให้แก้ไข |
| 400 | NULL_SEARCH_FILTER_NOT_SUPPORTED | ไม่รองรับ filter เป็น null |
| 400 | COLUMN_MAP_REQUIRES_EXACTLY_ONE_TARGET | ต้องเลือก ITEM_ID หรือ TARGET_FIELD อย่างเดียว |
| 400 | INSPECTOR_CODE_OR_NAME_REQUIRED | ต้องระบุข้อมูลผู้ตรวจอย่างน้อยหนึ่งช่อง |
| 400 | RESULT_VALUE_MUST_MATCH_VALUE_TYPE | ช่องผลตรวจไม่ตรงชนิด VALUE_TYPE |
| 400 | FIRE_CHECKSHEET_CONSTRAINT_VIOLATION | ข้อมูลผิด check/not-null/ขนาดคอลัมน์ของฐานข้อมูล |
| 404 | ชื่อตาราง_NOT_FOUND | ไม่พบแถวตาม key |
| 409 | FIRE_CHECKSHEET_DUPLICATE_RECORD | Primary Key หรือ unique key ซ้ำ |
| 409 | FIRE_CHECKSHEET_REFERENCED_RECORD_NOT_FOUND | ไม่พบแถวแม่ที่ FK อ้างถึง |
| 409 | FIRE_CHECKSHEET_RECORD_IN_USE | มีรายการลูกอ้างอิงอยู่ |
| 500 | FIRE_CHECKSHEET_DATABASE_ERROR | query ฐานข้อมูลล้มเหลว โดยไม่คืน SQL |

ข้อผิดพลาดผ่าน AllExceptionsFilter เดิมของแอปพลิเคชัน เช่น:

```json
{
  "statusCode": 404,
  "timestamp": "2026-11-19T00:00:00.000Z",
  "path": "/fire_checksheet/types/99",
  "message": "FIRE_CS_TYPE_MST_NOT_FOUND"
}
```

## การเรียกจาก Service อื่น

ให้ imports `FireChecksheetModule` ในโมดูลผู้เรียก แล้ว inject Service ตามตาราง
โมดูล export ทั้ง 7 Service โดยไม่ export Repository

```typescript
constructor(
    private readonly types: FireCsTypeMstService,
    private readonly results: FireCsFormResultService,
) {}

const type = await this.types.findOne({ TYPE_ID: 1 });
const rows = await this.types.search({ STATUS: '1', page: 1, limit: 20 });
const updated = await this.results.update(
    { NFRMNO: 1, VORGNO: '000001', CYEAR: '26', CYEAR2: '2026', NRUNNO: 1, DID: 1, ITEM_ID: 1 },
    { VALUE_TEXT: 'NG', REMARK: 'ตรวจพบความผิดปกติ' },
);
```

ทุก Service มี `search(query)`, `findOne(key)`, `create(dto)`, `update(key, dto)`, `remove(key)`
ใช้ DTO ของตารางนั้นตามชื่อไฟล์ข้างต้น และคืน Promise ของ response ที่อธิบายไว้
การเรียกตรงไม่ต้องสร้าง Express Request/Response หรือส่ง client IP
กรณีผู้เรียกเปิด transaction ครอบหลาย Service ต้องปล่อย error ออกไปให้กลไกของผู้เรียก rollback
ไม่กลืน exception แล้ว commit งานที่ควรล้มเหลวร่วมกัน

## Dependencies และข้อควรทราบ

ใช้ NestJS, TypeORM, class-validator และ class-transformer ที่ติดตั้งอยู่แล้ว
ไม่เพิ่มแพ็กเกจใหม่และไม่สร้างไฟล์ทดสอบ
ต้องมีตารางและ constraint ตาม DDL ที่ให้ไว้ พร้อมสิทธิ์ของ mitsuConnection ใน schema GPREPORT
กรณีต้องการสร้างหลายตารางพร้อมกันหรือออกเลขอัตโนมัติ ควรกำหนด contract และ transaction
ของ operation นั้นเพิ่มแยกจาก CRUD รายตารางนี้

### Missing or out-of-period inspection dates

INSPECTED_AT is required and must be a valid ISO date. The Checksheet importer
skips rows whose inspection date cannot be parsed or does not match the selected
month/year, including their answers. Skip counts are shown in the upload summary.
The upload API rejects null/missing dates and nonmatching periods before saving.
Existing records and database schema are unchanged; no ALTER TABLE is executed.

FIRE_CS_FORM_HEAD no longer contains SCOPE_CODE. Head DTOs and entity metadata
use the form key, TYPE_ID, FMONTH and FYEAR only. Duplicate checks remain per
TYPE_ID/FMONTH/FYEAR. The frontend uploads directly without a table preview;
duplicate outcomes are displayed with SweetAlert. FIRST AID header labels use
the stored INSPECTION_FREQUENCY without a default daily label or a duplicate
frequency line. Database schema changes are not executed by this update.
