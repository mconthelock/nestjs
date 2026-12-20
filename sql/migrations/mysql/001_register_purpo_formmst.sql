-- Phase 1.2.1 (MySQL - Home Test): Register PUR-PO in webform.FORMMST & FLOWMST
-- Target DB: webform (MySQL)

INSERT INTO `webform`.`FORMMST` (
    `NNO`, `VORGNO`, `CYEAR`, `NRUNNO`, `VNAME`, `VANAME`, `VDESC`,
    `DCREDATE`, `CCRETIME`, `VAUTHPAGE`, `VFORMPAGE`, `VDIR`,
    `NLIFETIME`, `CSTATUS`, `VDEVELOPER`
)
SELECT
    9, '120101', '26', 9,
    'Purchase Order Approval', 'PUR-PO',
    'Purchase Order Approval Form (Integrated with SCM)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    NULL,
    'http://localhost/form/purform/PUR-PO/form/main',
    NULL,
    6, '1', NULL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FORMMST` WHERE `VANAME` = 'PUR-PO'
);

-- Standard 2-step flow (Section/Dept Manager -> GM/Final Approver) for Home Test
INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    9, '120101', '26', '06', '05',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/purform/PUR-PO/form/main',
    '1', '1', '01', '1', NULL, '2'
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 9 AND `VORGNO` = '120101' AND `CYEAR` = '26' AND `CSTEPNO` = '06'
);

INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    9, '120101', '26', '05', '00',
    '21', 'SYSTEM', NULL,
    'http://localhost/form/purform/PUR-PO/form/main',
    '0', '1', '02', '1', NULL, '2'
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 9 AND `VORGNO` = '120101' AND `CYEAR` = '26' AND `CSTEPNO` = '05'
);
