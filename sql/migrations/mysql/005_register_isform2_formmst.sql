-- Register IS-FORM2 in webform.FORMMST & FLOWMST (MySQL - Home Test)
-- Target DB: webform (MySQL)

INSERT INTO `webform`.`FORMMST` (
    `NNO`, `VORGNO`, `CYEAR`, `NRUNNO`, `VNAME`, `VANAME`, `VDESC`,
    `DCREDATE`, `CCRETIME`, `VAUTHPAGE`, `VFORMPAGE`, `VDIR`,
    `NLIFETIME`, `CSTATUS`, `VDEVELOPER`
)
SELECT
    2, '050601', '26', 2,
    'Specification Confirmation', 'IS-FORM2',
    'แบบฟอร์มสรุปและยืนยันรายละเอียดความต้องการ (Spec Confirmation อ้างอิง FORM-1)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    NULL,
    'http://localhost/form/isform/FORM-2/form/main',
    NULL,
    6, '1', NULL
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FORMMST` WHERE `VANAME` = 'IS-FORM2'
);

INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    2, '050601', '26', '01', '02',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/isform/FORM-2/form/main',
    '1', '1', '01', '1', NULL, '2'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 2 AND `VORGNO` = '050601' AND `CYEAR` = '26' AND `CSTEPNO` = '01'
);

INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    2, '050601', '26', '02', '00',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/isform/FORM-2/form/main',
    '0', '1', '02', '1', NULL, '2'
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 2 AND `VORGNO` = '050601' AND `CYEAR` = '26' AND `CSTEPNO` = '02'
);
