-- ============================================================================
-- Migration: Add BUDGET_REQ_FORM_NO to PURSYS.PURCHASE_REQUISITIONS
-- Required before submitting a PR when TOTAL_AMOUNT_THB >= 100,000 THB.
-- ============================================================================

-- Oracle:
ALTER TABLE PURSYS.PURCHASE_REQUISITIONS ADD (
    BUDGET_REQ_FORM_NO VARCHAR2(100) NULL
);

COMMENT ON COLUMN PURSYS.PURCHASE_REQUISITIONS.BUDGET_REQ_FORM_NO IS
    'Budget Requisition Form reference number (mandatory on PR submit when TOTAL_AMOUNT_THB >= 100,000)';
