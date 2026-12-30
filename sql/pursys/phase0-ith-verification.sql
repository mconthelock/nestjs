-- ============================================================================
-- Phase 0.1 — Oracle Verification Script for AMECMFG.ITH (AS400 Inventory Transaction History)
-- Target Connection: datacenterConnection (Oracle / AMEC Network)
-- Purpose:
--   1. Confirm exact column names and data types on AMECMFG.ITH
--   2. Inspect sample TTYPE = 'P' (PO Receipt) records
--   3. Verify whether TQTY < 0 (Reverse / Return) exists for TTYPE = 'P'
--   4. Verify PO number column (TREF / TORD) formatting vs SCM ORDERS.ORD_PONO
-- ============================================================================

-- 1. Check all columns of AMECMFG.ITH (especially TTYPE, TPROD, TQTY, TTDTE, TSEQ, TWHS, TLOCT, TLOT, TREF, TORD, TCOM, TUSER)
SELECT
    COLUMN_ID,
    COLUMN_NAME,
    DATA_TYPE,
    DATA_LENGTH,
    DATA_PRECISION,
    DATA_SCALE,
    NULLABLE
FROM ALL_TAB_COLUMNS
WHERE OWNER = 'AMECMFG'
  AND TABLE_NAME = 'ITH'
ORDER BY COLUMN_ID;

-- 2. Inspect latest 20 rows where TTYPE = 'P' (PO Receiving)
SELECT *
FROM (
    SELECT
        TSEQ,
        TTYPE,
        TPROD,
        TQTY,
        TTDTE,
        TWHS,
        TLOCT,
        TLOT,
        TREF,
        TORD,
        TCOM,
        TUSER
    FROM AMECMFG.ITH
    WHERE TRIM(TTYPE) = 'P'
    ORDER BY TTDTE DESC, TSEQ DESC
)
WHERE ROWNUM <= 20;

-- 3. Check TQTY sign distribution for TTYPE = 'P' (confirm whether TQTY < 0 reverse rows exist)
SELECT
    CASE
        WHEN TQTY > 0 THEN 'POSITIVE (RECEIPT)'
        WHEN TQTY < 0 THEN 'NEGATIVE (REVERSE)'
        ELSE 'ZERO'
    END AS QTY_SIGN,
    COUNT(*) AS ROW_CNT,
    MIN(TTDTE) AS MIN_TTDTE,
    MAX(TTDTE) AS MAX_TTDTE
FROM AMECMFG.ITH
WHERE TRIM(TTYPE) = 'P'
GROUP BY
    CASE
        WHEN TQTY > 0 THEN 'POSITIVE (RECEIPT)'
        WHEN TQTY < 0 THEN 'NEGATIVE (REVERSE)'
        ELSE 'ZERO'
    END;

-- 4. Inspect sample Reverse rows (TQTY < 0) if any exist
SELECT *
FROM (
    SELECT TSEQ, TTYPE, TPROD, TQTY, TTDTE, TWHS, TLOCT, TLOT, TREF, TORD, TCOM, TUSER
    FROM AMECMFG.ITH
    WHERE TRIM(TTYPE) = 'P'
      AND TQTY < 0
    ORDER BY TTDTE DESC, TSEQ DESC
)
WHERE ROWNUM <= 20;

-- 5. Verify PO Number formatting (length, leading/trailing spaces) to compare with SCM ORDERS.ORD_PONO
SELECT
    MIN(LENGTH(TRIM(TREF))) AS MIN_TREF_LEN,
    MAX(LENGTH(TRIM(TREF))) AS MAX_TREF_LEN,
    MIN(LENGTH(TRIM(TO_CHAR(TORD)))) AS MIN_TORD_LEN,
    MAX(LENGTH(TRIM(TO_CHAR(TORD)))) AS MAX_TORD_LEN,
    COUNT(CASE WHEN TREF IS NOT NULL AND TREF <> TRIM(TREF) THEN 1 END) AS TREF_HAS_SPACES
FROM AMECMFG.ITH
WHERE TRIM(TTYPE) = 'P'
  AND ROWNUM <= 10000;
