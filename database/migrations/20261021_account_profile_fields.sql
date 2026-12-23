-- Add optional account profile location fields on existing installations.
SET @account_profile_schema = DATABASE();

SET @account_profile_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @account_profile_schema AND TABLE_NAME = 'users' AND COLUMN_NAME = 'profile_province') = 0,
  'ALTER TABLE users ADD COLUMN profile_province VARCHAR(100) NULL AFTER whatsapp_number',
  'SELECT 1'
);
PREPARE account_profile_stmt FROM @account_profile_sql;
EXECUTE account_profile_stmt;
DEALLOCATE PREPARE account_profile_stmt;

SET @account_profile_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @account_profile_schema AND TABLE_NAME = 'users' AND COLUMN_NAME = 'profile_district') = 0,
  'ALTER TABLE users ADD COLUMN profile_district VARCHAR(100) NULL AFTER profile_province',
  'SELECT 1'
);
PREPARE account_profile_stmt FROM @account_profile_sql;
EXECUTE account_profile_stmt;
DEALLOCATE PREPARE account_profile_stmt;

SET @account_profile_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @account_profile_schema AND TABLE_NAME = 'users' AND COLUMN_NAME = 'profile_city') = 0,
  'ALTER TABLE users ADD COLUMN profile_city VARCHAR(120) NULL AFTER profile_district',
  'SELECT 1'
);
PREPARE account_profile_stmt FROM @account_profile_sql;
EXECUTE account_profile_stmt;
DEALLOCATE PREPARE account_profile_stmt;