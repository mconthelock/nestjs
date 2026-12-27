-- Phase 1.4 (MySQL 8.0 - Home Test): Register PUR-PR in webform.FORMMST & FLOWMST
-- Target DB: webform (MySQL)

INSERT INTO `webform`.`FORMMST` (
    `NNO`, `VORGNO`, `CYEAR`, `NRUNNO`, `VNAME`, `VANAME`, `VDESC`,
    `DCREDATE`, `CCRETIME`, `VAUTHPAGE`, `VFORMPAGE`, `VDIR`,
    `NLIFETIME`, `CSTATUS`, `VDEVELOPER`
)
SELECT
    10, '120101', '26', 10,
    'Purchase Requisition', 'PUR-PR',
    'Purchase Requisition Approval Form (Quotation-Driven, 3-Group Flow: Requestor -> Budget -> Purchaser)',
    CURDATE(), DATE_FORMAT(NOW(), '%H:%i:%s'),
    NULL,
    'http://localhost/form/purform/PUR-PR/form/main',
    'purform',
    6, '1', NULL
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FORMMST` WHERE `VANAME` = 'PUR-PR'
);

-- Group 1 (REQ_GRP): Standard Requestor Org Tree (Section/Dept Mgr -> Div/GM)
-- Group 2 (BUDGET_GRP) and Group 3 (PUR_GRP) are dynamically appended at Submit/Resubmit time
-- from PURSYS.BUDGET_APPROVAL_RULES and PURSYS.PURCHASER_COST_CENTER_MAP.
INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    10, '120101', '26', '06', '05',
    '30', 'SYSTEM', NULL,
    'http://localhost/form/purform/PUR-PR/form/main',
    '1', '1', 'REQ_GRP', '1', NULL, '2'
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 10 AND `VORGNO` = '120101' AND `CYEAR` = '26' AND `CSTEPNO` = '06'
);

INSERT INTO `webform`.`FLOWMST` (
    `NFRMNO`, `VORGNO`, `CYEAR`, `CSTEPNO`, `CSTEPNEXTNO`,
    `VPOSNO`, `VAPVNO`, `VAPVORGNO`, `VURL`, `CSTART`,
    `CTYPE`, `CEXTDATA`, `CAPVTYPE`, `CREJTYPE`, `CAPPLYALL`
)
SELECT
    10, '120101', '26', '05', '00',
    '21', 'SYSTEM', NULL,
    'http://localhost/form/purform/PUR-PR/form/main',
    '0', '1', 'REQ_GRP', '1', NULL, '2'
WHERE NOT EXISTS (
    SELECT 1 FROM `webform`.`FLOWMST`
    WHERE `NFRMNO` = 10 AND `VORGNO` = '120101' AND `CYEAR` = '26' AND `CSTEPNO` = '05'
);
