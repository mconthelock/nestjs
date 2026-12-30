-- ============================================================================
-- Migration: Add CREATED_BY and DEPT_CODE to PURSYS.QUOTATIONS
-- Supports department-scoped Quotation visibility (DATA_SCOPE = DEPT)
-- and creator-only DRAFT deletion (CREATED_BY = current user empno).
-- ============================================================================

-- Oracle:
ALTER TABLE PURSYS.QUOTATIONS ADD (
    CREATED_BY VARCHAR2(50) NULL,
    DEPT_CODE  VARCHAR2(50) NULL
);

CREATE INDEX PURSYS.IDX_QUOTATIONS_DEPT ON PURSYS.QUOTATIONS (DEPT_CODE);

COMMENT ON COLUMN PURSYS.QUOTATIONS.CREATED_BY IS 'Employee code (SEMPNO) of the quotation creator';
COMMENT ON COLUMN PURSYS.QUOTATIONS.DEPT_CODE  IS 'Department code (SDEPCODE) of the quotation owner department';
