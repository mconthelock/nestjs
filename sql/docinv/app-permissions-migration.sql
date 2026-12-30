-- ============================================================================
-- DOCINV App-Level RBAC & Per-User Permission Override Migration (Oracle)
-- Backward-compatible extension for itadmin (DOCINV.APP_USERS / APP_USERS_GROUP / APP_MENU)
-- ============================================================================

-- 1. Master list of Permission Keys per Program (APP_ID)
CREATE TABLE DOCINV.APP_PERMISSIONS (
    PROGRAM      NUMBER        NOT NULL,
    PERM_KEY     VARCHAR2(100) NOT NULL,
    MODULE       VARCHAR2(50)  NOT NULL,
    DESCRIPTION  VARCHAR2(255),
    STATUS       NUMBER(1)     DEFAULT 1 NOT NULL,
    UPDATED_BY   VARCHAR2(20),
    UPDATED_AT   DATE          DEFAULT SYSDATE NOT NULL,
    CONSTRAINT PK_APP_PERMISSIONS PRIMARY KEY (PROGRAM, PERM_KEY)
);

-- 2. Group -> Permission mapping with Data Scope (OWN | DEPT | DIV | ALL)
CREATE TABLE DOCINV.APP_PERMISSIONS_GROUP (
    PROGRAM      NUMBER        NOT NULL,
    GROUP_ID     NUMBER        NOT NULL,
    PERM_KEY     VARCHAR2(100) NOT NULL,
    DATA_SCOPE   VARCHAR2(20)  DEFAULT 'DEPT' NOT NULL,
    UPDATED_BY   VARCHAR2(20),
    UPDATED_AT   DATE          DEFAULT SYSDATE NOT NULL,
    CONSTRAINT PK_APP_PERMISSIONS_GROUP PRIMARY KEY (PROGRAM, GROUP_ID, PERM_KEY),
    CONSTRAINT CK_AGP_DATA_SCOPE CHECK (DATA_SCOPE IN ('OWN', 'DEPT', 'DIV', 'ALL')),
    CONSTRAINT FK_AGP_PERM FOREIGN KEY (PROGRAM, PERM_KEY)
        REFERENCES DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY) ON DELETE CASCADE
);

-- 3. Per-User Override (ALLOW / DENY) on top of Group Permissions
CREATE TABLE DOCINV.APP_PERMISSIONS_USER (
    PROGRAM      NUMBER        NOT NULL,
    USERS_ID     VARCHAR2(20)  NOT NULL,
    PERM_KEY     VARCHAR2(100) NOT NULL,
    EFFECT       VARCHAR2(10)  NOT NULL,
    DATA_SCOPE   VARCHAR2(20),
    REMARK       VARCHAR2(255),
    UPDATED_BY   VARCHAR2(20),
    UPDATED_AT   DATE          DEFAULT SYSDATE NOT NULL,
    CONSTRAINT PK_APP_PERMISSIONS_USER PRIMARY KEY (PROGRAM, USERS_ID, PERM_KEY),
    CONSTRAINT CK_AUP_EFFECT CHECK (EFFECT IN ('ALLOW', 'DENY')),
    CONSTRAINT CK_AUP_DATA_SCOPE CHECK (DATA_SCOPE IS NULL OR DATA_SCOPE IN ('OWN', 'DEPT', 'DIV', 'ALL')),
    CONSTRAINT FK_AUP_PERM FOREIGN KEY (PROGRAM, PERM_KEY)
        REFERENCES DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY) ON DELETE CASCADE
);

CREATE INDEX DOCINV.IDX_AGP_PROG_GRP  ON DOCINV.APP_PERMISSIONS_GROUP (PROGRAM, GROUP_ID);
CREATE INDEX DOCINV.IDX_AUP_PROG_USER ON DOCINV.APP_PERMISSIONS_USER (PROGRAM, USERS_ID);

-- ============================================================================
-- Example Seed Data for Procurement App (replace :APP_ID with actual APP_ID)
-- ============================================================================
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'vendor:read_basic',       'VENDOR', 'View basic vendor profile (name, code)');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'vendor:read_full',        'VENDOR', 'View full sensitive vendor profile (bank, tax, pricing)');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'vendor:write',            'VENDOR', 'Create / edit vendor master');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'pr:read',                 'PR',     'View purchase requisitions');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'pr:create',               'PR',     'Create / submit purchase requisitions');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'budget:plan_edit',        'BUDGET', 'Edit 5-year budget & payment plan');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'budget:gl_map',           'BUDGET', 'Map leaf categories to GL accounts (Accounting)');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'budget:cycle_manage',     'BUDGET', 'Open/close cycles & trigger OB roll-over');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'budget:preview_in_review','BUDGET', 'Toggle Include In Review in budget reports');
-- INSERT INTO DOCINV.APP_PERMISSIONS (PROGRAM, PERM_KEY, MODULE, DESCRIPTION) VALUES (12, 'budget:cash_flow',        'BUDGET', 'View Cash Flow / Payment Plan report');
