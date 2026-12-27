-- Register IS-FORM4 in webform.FORMMST & FLOWMST (MySQL - Home Test)
-- Target DB: webform (MySQL)
-- Form Key: NNO = 4, VORGNO = '050601', CYEAR = '23', VANAME = 'IS-FORM4'

INSERT INTO `webform`.`FORMMST` (
    `NNO`, `VORGNO`, `CYEAR`, `NRUNNO`, `VNAME`, `VANAME`, `VDESC`,
    `DCREDATE`, `CCRETIME`, `VAUTHPAGE`, `VFORMPAGE`, `VDIR`,
    `NLIFETIME`, `CSTATUS`, `VDEVELOPER`
)
SELECT
    4, '050601', '23', 4,
    'Post-Implementation Evaluation', 'IS-FORM4',
    'แบบฟอร์มประเมินผลลัพธ์และ Actual Benefit หลังใช้งานจริง 1 เดือน (อ้างอิง FORM-1 / IS-DEV)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    NULL,
    'http://localhost/form/isform/FORM-4/form/main',
    NULL,
    6, '1', NULL
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FORMMST` WHERE `VANAME` = 'IS-FORM4'
);

-- Configure FLOWMST: Step 01 (FORM-1 Requester Evaluation & Approve) -> Step 00 (Complete)
INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    4, '050601', '23', '01', '00',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/isform/FORM-4/form/main',
    '1', '1', '01', '1', NULL, '2'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 4 AND `VORGNO` = '050601' AND `CYEAR` = '23' AND `CSTEPNO` = '01'
);
