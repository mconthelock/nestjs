-- ============================================================================
-- Migration: Add OWNERS column to PURSYS.CATEGORIES for multi-level org scoping
-- Supports Division (SDIVCODE), Department (SDEPCODE), Section (SSECCODE),
-- or 'ALL' (shared across all departments), stored as comma-separated codes.
-- Child categories with NULL OWNERS inherit from their parent category.
-- ============================================================================

-- Oracle:
ALTER TABLE PURSYS.CATEGORIES ADD (
    OWNERS VARCHAR2(1000) NULL
);

COMMENT ON COLUMN PURSYS.CATEGORIES.OWNERS IS
    'Comma-separated org codes (SDIVCODE/SDEPCODE/SSECCODE) or ALL; NULL inherits from parent';

-- Optional: default existing root categories to ALL so existing users keep access until configured
-- UPDATE PURSYS.CATEGORIES SET OWNERS = 'ALL' WHERE PARENT_ID IS NULL AND OWNERS IS NULL;
-- COMMIT;
