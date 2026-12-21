-- ============================================================================
-- Table: GPREPORT.GPUNA_FORM
-- Purpose: Store monthly Stock Uniform movement report snapshots for GP-UNA
-- ============================================================================

CREATE TABLE GPREPORT.GPUNA_FORM (
    NFRMNO        NUMBER        NOT NULL,
    VORGNO        VARCHAR2(20)  NOT NULL,
    CYEAR         VARCHAR2(10)  NOT NULL,
    CYEAR2        VARCHAR2(10)  NOT NULL,
    NRUNNO        NUMBER        NOT NULL,
    REPORT_YEAR   NUMBER(4)     NOT NULL,
    REPORT_MONTH  NUMBER(2)     NOT NULL,
    PERIOD_START  DATE,
    PERIOD_END    DATE,
    REPORT_DATA   CLOB,
    CREATE_DATE   DATE          DEFAULT SYSDATE,
    CREATE_BY     VARCHAR2(20),
    UPDATE_DATE   DATE          DEFAULT SYSDATE,
    UPDATE_BY     VARCHAR2(20),
    CONSTRAINT PK_GPUNA_FORM PRIMARY KEY (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO),
    CONSTRAINT CHK_GPUNA_MONTH CHECK (REPORT_MONTH BETWEEN 1 AND 12)
);

CREATE INDEX GPREPORT.IDX_GPUNA_FORM_PERIOD
    ON GPREPORT.GPUNA_FORM (REPORT_YEAR, REPORT_MONTH);

COMMENT ON TABLE  GPREPORT.GPUNA_FORM IS 'GP-UNA Monthly Uniform Stock Movement Report';
COMMENT ON COLUMN GPREPORT.GPUNA_FORM.REPORT_YEAR  IS 'Report calendar year (YYYY)';
COMMENT ON COLUMN GPREPORT.GPUNA_FORM.REPORT_MONTH IS 'Report calendar month (1-12)';
COMMENT ON COLUMN GPREPORT.GPUNA_FORM.PERIOD_START IS 'Start date of report period (1st of month)';
COMMENT ON COLUMN GPREPORT.GPUNA_FORM.PERIOD_END   IS 'End date of report period (last day of month)';
COMMENT ON COLUMN GPREPORT.GPUNA_FORM.REPORT_DATA  IS 'JSON snapshot of computed report sections (1-5) and CATGROUP breakdown';

-- Grant privileges to WEBFORM user if API connects via WEBFORM schema user
-- GRANT SELECT, INSERT, UPDATE, DELETE ON GPREPORT.GPUNA_FORM TO WEBFORM;
