-- Register IS-FORM3 in webform.FORMMST & FLOWMST (MySQL - Home Test)
-- Target DB: webform (MySQL)

INSERT INTO `webform`.`FORMMST` (
    `NNO`, `VORGNO`, `CYEAR`, `NRUNNO`, `VNAME`, `VANAME`, `VDESC`,
    `DCREDATE`, `CCRETIME`, `VAUTHPAGE`, `VFORMPAGE`, `VDIR`,
    `NLIFETIME`, `CSTATUS`, `VDEVELOPER`
)
SELECT
    3, '050601', '26', 3,
    'Programmer Work Schedule', 'IS-FORM3',
    'แบบฟอร์มกำหนดตารางการทำงานของโปรแกรมเมอร์ (อ้างอิง FORM-1)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    NULL,
    'http://localhost/form/isform/FORM-3/form/main',
    NULL,
    6, '1', NULL
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FORMMST` WHERE `VANAME` = 'IS-FORM3'
);

INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    3, '050601', '26', '01', '00',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/isform/FORM-3/form/main',
    '1', '1', '01', '1', NULL, '2'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 3 AND `VORGNO` = '050601' AND `CYEAR` = '26' AND `CSTEPNO` = '01'
);
