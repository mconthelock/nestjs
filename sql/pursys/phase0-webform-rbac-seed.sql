-- ============================================================================
-- Phase 0.3 & 0.4 — Webform Master (QA-SCL, PUR-DBN) + DOCINV Menu & RBAC Seed
-- Target Local Dev: MySQL (webform, docinv) | Production: Oracle (WEBFORM, DOCINV)
-- Procurement APP_ID = 35
-- User Groups (PROGRAM = 35):
--   0=ADM (admin), 1=PUR (pur), 2=PAD (pad), 3=ACC (acc),
--   4=WH (wh), 5=BP (bp), 6=USR (usr), 7=VIW (viw)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0.3 WEBFORM.FORMMST & WEBFORM.FLOWMST (MySQL Local Dev — Idempotent)
-- ----------------------------------------------------------------------------

-- 0.3.1 QA-SCL (Quality Claim Slip) — Org: 000401 (QC DEPT.), Year: 26, NNO: 28
DELETE FROM webform.FLOWMST WHERE NFRMNO = 28 AND VORGNO = '000401' AND CYEAR = '26';
DELETE FROM webform.FORMMST WHERE NNO = 28 AND VORGNO = '000401' AND CYEAR = '26';

INSERT INTO webform.FORMMST (
    NNO, VORGNO, CYEAR, NRUNNO, VNAME, VANAME, VDESC,
    DCREDATE, CCRETIME, VFORMPAGE, NLIFETIME, CSTATUS, CCREATED
) VALUES (
    28, '000401', '26', 0,
    'Quality Claim Slip', 'QA-SCL',
    'Supplier Quality Claim Slip (QCR -> QCI/QCE -> QCM -> PUR)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    'http://localhost/form/qaform/QA-SCL/form/main',
    12, '1', '1'
);

-- QA-SCL Approval Flow: QCR (Requester) -> QCI/QCE (51) -> QCM (04) -> PUR (75) -> Final (00)
INSERT INTO webform.FLOWMST (
    NFRMNO, VORGNO, CYEAR, CSTEPNO, CSTEPNEXTNO, VPOSNO, VAPVNO, VAPVORGNO,
    VURL, CSTART, CTYPE, CEXTDATA, CAPVTYPE, CREJTYPE, CAPPLYALL
) VALUES
(28, '000401', '26', '51', '04', NULL, 'SYSTEM', '000401', 'http://localhost/form/qaform/QA-SCL/form/main', '1', '3', '01', '1', '1', '0'),
(28, '000401', '26', '04', '75', '20', 'SYSTEM', '000401', 'http://localhost/form/qaform/QA-SCL/form/main', '0', '1', '02', '1', '1', '2'),
(28, '000401', '26', '75', '00', NULL, 'SYSTEM', '090601', 'http://localhost/form/qaform/QA-SCL/form/main', '0', '3', '03', '1', '1', '0');

-- 0.3.2 PUR-DBN (Purchase Debit Note) — Org: 090601 (PUS DEPT.), Year: 26, NNO: 29
DELETE FROM webform.FLOWMST WHERE NFRMNO = 29 AND VORGNO = '090601' AND CYEAR = '26';
DELETE FROM webform.FORMMST WHERE NNO = 29 AND VORGNO = '090601' AND CYEAR = '26';

INSERT INTO webform.FORMMST (
    NNO, VORGNO, CYEAR, NRUNNO, VNAME, VANAME, VDESC,
    DCREDATE, CCRETIME, VFORMPAGE, NLIFETIME, CSTATUS, CCREATED
) VALUES (
    29, '090601', '26', 0,
    'Purchase Debit Note', 'PUR-DBN',
    'Purchase Debit Note from QA-SCL (PUR -> PUR Manager -> ACC)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    'http://localhost/form/purform/PUR-DBN/form/main',
    12, '1', '1'
);

-- PUR-DBN Approval Flow: PUR (Requester) -> PUR SEM (06) -> PUR DEM (04) -> ACC/FIN DEM (21) -> Final (00)
INSERT INTO webform.FLOWMST (
    NFRMNO, VORGNO, CYEAR, CSTEPNO, CSTEPNEXTNO, VPOSNO, VAPVNO, VAPVORGNO,
    VURL, CSTART, CTYPE, CEXTDATA, CAPVTYPE, CREJTYPE, CAPPLYALL
) VALUES
(29, '090601', '26', '06', '04', '30', 'SYSTEM', '090601', 'http://localhost/form/purform/PUR-DBN/form/main', '1', '1', '01', '1', '1', '2'),
(29, '090601', '26', '04', '21', '20', 'SYSTEM', '090601', 'http://localhost/form/purform/PUR-DBN/form/main', '0', '1', '02', '1', '1', '2'),
(29, '090601', '26', '21', '00', '20', 'SYSTEM', '040401', 'http://localhost/form/purform/PUR-DBN/form/main', '0', '2', '03', '1', '1', '2');

-- ----------------------------------------------------------------------------
-- 0.4 DOCINV Menu (APP_MENU / APP_MENU_USERS) & RBAC (APP_PERMISSIONS / GROUP)
-- ----------------------------------------------------------------------------

-- 0.4.1 Add WH Receiving child menu (MENU_ID = 644) under parent Goods receive (MENU_ID = 624)
DELETE FROM docinv.APP_MENU WHERE MENU_ID = 644 AND MENU_PROGRAM = 35;

INSERT INTO docinv.APP_MENU (
    MENU_ID, MENU_DISPLAY, MENU_CLASS, MENU_TYPE, MENU_TOP, MENU_SEQ,
    MENU_LINK, MENU_REMARK, MENU_PROGRAM, MENU_NO, MENU_STATUS, MENU_TNAME, MENU_ICON
) VALUES (
    644, 'WH Receiving', 'nav-receiving', 2, 624, 1,
    'receiving', 'WH Receiving Summary & AS400 ITH Sync', 35, NULL, 1,
    'WH Receiving', '<i class="fi fi-rr-boxes"></i>'
);

-- Grant parent menu (624) & child menu (644) in APP_MENU_USERS for groups with receiving:read
-- Groups: 0=ADM, 1=PUR, 2=PAD, 3=ACC, 4=WH, 6=USR, 7=VIW
INSERT IGNORE INTO docinv.APP_MENU_USERS (MENU_ID, USERS_GROUP, PROGRAM) VALUES
(624, 0, 35), (624, 1, 35), (624, 2, 35), (624, 3, 35), (624, 4, 35), (624, 6, 35), (624, 7, 35),
(644, 0, 35), (644, 1, 35), (644, 2, 35), (644, 3, 35), (644, 4, 35), (644, 6, 35), (644, 7, 35);

-- 0.4.2 Register RBAC Permission Keys in DOCINV.APP_PERMISSIONS
INSERT INTO docinv.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION, STATUS, UPDATED_BY)
VALUES
(35, 'receiving:read',   'RECEIVING', 'ดูสรุปการรับสินค้า WH Receiving และประวัติการรับของ PO (กรองตาม DATA_SCOPE)', 1, 'SYSTEM'),
(35, 'receiving:sync',   'RECEIVING', 'สั่ง Sync ข้อมูลการรับสินค้าจาก AS400 (ITH) แบบ On-Demand', 1, 'SYSTEM'),
(35, 'debit_note:write', 'RECEIVING', 'สร้างและส่งอนุมัติใบลดหนี้ Purchase Debit Note (PUR-DBN) จาก QA-SCL', 1, 'SYSTEM')
ON DUPLICATE KEY UPDATE
    MODULE      = VALUES(MODULE),
    DESCRIPTION = VALUES(DESCRIPTION),
    STATUS      = VALUES(STATUS),
    UPDATED_BY  = VALUES(UPDATED_BY);

-- 0.4.3 Map Group Permissions & Data Scopes in DOCINV.APP_PERMISSIONS_GROUP
-- receiving:read   -> ALL: admin(0), pur(1), pad(2), acc(3), wh(4) | DEPT: usr(6), viw(7)
-- receiving:sync   -> ALL: admin(0), pur(1), pad(2), wh(4)
-- debit_note:write -> ALL: admin(0), pur(1), pad(2)
INSERT INTO docinv.APP_PERMISSIONS_GROUP (PROGRAM, GROUP_ID, PERM_KEY, DATA_SCOPE, UPDATED_BY)
VALUES
(35, 0, 'receiving:read',   'ALL',  'SYSTEM'),
(35, 1, 'receiving:read',   'ALL',  'SYSTEM'),
(35, 2, 'receiving:read',   'ALL',  'SYSTEM'),
(35, 3, 'receiving:read',   'ALL',  'SYSTEM'),
(35, 4, 'receiving:read',   'ALL',  'SYSTEM'),
(35, 6, 'receiving:read',   'DEPT', 'SYSTEM'),
(35, 7, 'receiving:read',   'DEPT', 'SYSTEM'),
(35, 0, 'receiving:sync',   'ALL',  'SYSTEM'),
(35, 1, 'receiving:sync',   'ALL',  'SYSTEM'),
(35, 2, 'receiving:sync',   'ALL',  'SYSTEM'),
(35, 4, 'receiving:sync',   'ALL',  'SYSTEM'),
(35, 0, 'debit_note:write', 'ALL',  'SYSTEM'),
(35, 1, 'debit_note:write', 'ALL',  'SYSTEM'),
(35, 2, 'debit_note:write', 'ALL',  'SYSTEM')
ON DUPLICATE KEY UPDATE
    DATA_SCOPE = VALUES(DATA_SCOPE),
    UPDATED_BY = VALUES(UPDATED_BY);
