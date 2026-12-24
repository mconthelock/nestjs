-- Add CONFIRM_SHEET_NO to ISDEV_DEVELOPER for ITGC close-job tracking (overview-only / type 3 dev requests)
ALTER TABLE webform.ISDEV_DEVELOPER
    ADD COLUMN CONFIRM_SHEET_NO VARCHAR(100) NULL AFTER DEV_TITLE;

-- Oracle equivalent (if deploying to Oracle WEBFORM schema):
-- ALTER TABLE WEBFORM.ISDEV_DEVELOPER ADD (CONFIRM_SHEET_NO VARCHAR2(100));
