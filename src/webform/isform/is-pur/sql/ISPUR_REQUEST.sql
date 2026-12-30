-- Oracle DDL for IS-PUR (Procurement System User Registration & Special Permission Request)
CREATE TABLE WEBFORM.ISPUR_REQUEST (
    NFRMNO              NUMBER(10)      NOT NULL,
    VORGNO              VARCHAR2(10)    NOT NULL,
    CYEAR               VARCHAR2(4)     NOT NULL,
    CYEAR2              VARCHAR2(4)     NOT NULL,
    NRUNNO              NUMBER(10)      NOT NULL,
    PROGRAM             NUMBER(10)      DEFAULT 35 NOT NULL,  -- Target APP_ID in DOCINV (35 = Procurement)
    REQ_TYPE            NUMBER(2)       DEFAULT 1 NOT NULL,   -- 1=New Registration, 2=Modify Group/Permission
    STATUS              NUMBER(2)       DEFAULT 1 NOT NULL,   -- 0=Draft, 1=Submitted, 2=Approved & Provisioned, 9=Rejected/Cancelled
    TARGET_EMPNO        VARCHAR2(20)    NOT NULL,             -- Employee ID registered/updated in Procurement
    CURRENT_GROUP_ID    NUMBER(10),                           -- Existing USERS_GROUP in DOCINV.APP_USERS (if any)
    GROUP_ID            NUMBER(10)      NOT NULL,             -- Requested GROUP_ID in DOCINV.APP_USERS_GROUP
    REASON              VARCHAR2(1000),                       -- Business justification / reason
    REQ_ORG             VARCHAR2(20),
    REQ_PIC             VARCHAR2(20),
    REQ_DATE            DATE,
    PROVISIONED_BY      VARCHAR2(20),                         -- Approver (CEXTDATA = 01) who provisioned permissions
    PROVISIONED_AT      DATE,                                 -- Timestamp when IT Admin permissions were applied
    PROVISION_ACTION    VARCHAR2(20),                         -- CREATED or UPDATED
    MAIL_SENT_AT        DATE,                                 -- Timestamp when user notification email was sent
    CONSTRAINT PK_ISPUR_REQUEST PRIMARY KEY (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO)
);

CREATE TABLE WEBFORM.ISPUR_PERMISSION (
    NFRMNO              NUMBER(10)      NOT NULL,
    VORGNO              VARCHAR2(10)    NOT NULL,
    CYEAR               VARCHAR2(4)     NOT NULL,
    CYEAR2              VARCHAR2(4)     NOT NULL,
    NRUNNO              NUMBER(10)      NOT NULL,
    PERM_KEY            VARCHAR2(100)   NOT NULL,             -- Permission key from DOCINV.APP_PERMISSIONS
    EFFECT              VARCHAR2(10)    DEFAULT 'ALLOW' NOT NULL, -- ALLOW or DENY
    DATA_SCOPE          VARCHAR2(10),                         -- OWN, DEPT, DIV, ALL (NULL when EFFECT = DENY)
    REMARK              VARCHAR2(500),
    CONSTRAINT PK_ISPUR_PERMISSION PRIMARY KEY (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, PERM_KEY),
    CONSTRAINT FK_ISPUR_PERM_REQ FOREIGN KEY (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO)
        REFERENCES WEBFORM.ISPUR_REQUEST (NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO) ON DELETE CASCADE
);

COMMENT ON TABLE  WEBFORM.ISPUR_REQUEST IS 'IS-PUR Procurement System User Registration & Special Permission Request';
COMMENT ON COLUMN WEBFORM.ISPUR_REQUEST.REQ_TYPE IS '1=New Registration, 2=Modify Group/Permission';
COMMENT ON COLUMN WEBFORM.ISPUR_REQUEST.STATUS IS '0=Draft, 1=Submitted, 2=Approved & Provisioned, 9=Rejected/Cancelled';
COMMENT ON COLUMN WEBFORM.ISPUR_REQUEST.PROVISION_ACTION IS 'CREATED (new APP_USERS) or UPDATED (existing APP_USERS)';
COMMENT ON TABLE  WEBFORM.ISPUR_PERMISSION IS 'IS-PUR Requested Special Permissions (Tab 3 User Overrides in DOCINV.APP_PERMISSIONS_USER)';
