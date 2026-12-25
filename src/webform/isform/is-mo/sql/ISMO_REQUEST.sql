-- Oracle DDL for IS-MO (Hardware Repair, Software Issue & Software Installation Request)
CREATE TABLE WEBFORM.ISMO_REQUEST (
    NFRMNO              NUMBER(10)      NOT NULL,
    VORGNO              VARCHAR2(10)    NOT NULL,
    CYEAR               VARCHAR2(4)     NOT NULL,
    CYEAR2              VARCHAR2(4)     NOT NULL,
    NRUNNO              NUMBER(10)      NOT NULL,
    REQ_TYPE            NUMBER(2)       NOT NULL,       -- 1=Hardware Repair, 2=Software Issue, 3=Software Install
    PRIORITY            NUMBER(2)       DEFAULT 1 NOT NULL, -- 1=Normal, 2=High, 3=Urgent
    STATUS              NUMBER(2)       DEFAULT 1 NOT NULL, -- 0=Draft, 1=Submitted, 2=In Progress, 3=Completed, 9=Cancelled
    TITLE               VARCHAR2(200)   NOT NULL,
    DETAIL              VARCHAR2(2000),
    COMPUTER_NAME       VARCHAR2(100)   NOT NULL,
    COMPUTER_UID        VARCHAR2(50),
    LOCATION            VARCHAR2(200)   NOT NULL,
    CONTACT_TEL         VARCHAR2(50),
    EXPECTED_DATE       DATE,
    REQ_ORG             VARCHAR2(20),
    REQ_PIC             VARCHAR2(20),
    REQ_DATE            DATE,
    SW_NAME             VARCHAR2(200),
    SW_VERSION          VARCHAR2(100),
    SW_REASON           VARCHAR2(1000),
    SUPPORT_PIC         VARCHAR2(20),
    PLAN_START_DATE     DATE,
    PLAN_END_DATE       DATE,
    PLAN_HOURS          NUMBER(7,2),
    SUPPORT_STATUS      NUMBER(2),                      -- 1=Pending, 2=In Progress, 3=Completed, 4=Waiting Parts/Vendor
    ROOT_CAUSE          VARCHAR2(1000),
    ACTION_TAKEN        VARCHAR2(2000),
    ACTUAL_START_DATE   DATE,
    ACTUAL_END_DATE     DATE,
    ACTUAL_HOURS        NUMBER(7,2),
    PLAN_HOURS          NUMBER(7,2),                    -- Planned hours assigned by Manager when assigning SUPPORT_PIC
    ACTUAL_HOURS        NUMBER(7,2),                    -- Actual hours spent by Support team
    SUPPORT_UPDATED_BY  VARCHAR2(20),
    SUPPORT_UPDATED_AT  DATE,
    CONSTRAINT PK_ISMO_REQUEST PRIMARY KEY (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO)
);

COMMENT ON TABLE  WEBFORM.ISMO_REQUEST IS 'IS-MO Hardware Repair, Software Issue & Software Installation Request';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.REQ_TYPE IS '1=Hardware Repair, 2=Software Issue, 3=Software Install';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.PRIORITY IS '1=Normal, 2=High, 3=Urgent';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.STATUS IS '0=Draft, 1=Submitted, 2=In Progress, 3=Completed, 9=Cancelled';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.SUPPORT_STATUS IS '1=Pending, 2=In Progress, 3=Completed, 4=Waiting Parts/Vendor';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.PLAN_HOURS IS 'Planned workload hours assigned by Manager when assigning SUPPORT_PIC';
COMMENT ON COLUMN WEBFORM.ISMO_REQUEST.ACTUAL_HOURS IS 'Actual workload hours logged by Support team';

-- Migration for existing table:
-- ALTER TABLE WEBFORM.ISMO_REQUEST ADD (
--     PLAN_HOURS   NUMBER(7,2),
--     ACTUAL_HOURS NUMBER(7,2)
-- );
