SET @moderation_strikes_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'image_moderation_strikes'
);
SET @moderation_strikes_sql = IF(
  @moderation_strikes_column_exists = 0,
  'ALTER TABLE users ADD COLUMN image_moderation_strikes INT UNSIGNED NOT NULL DEFAULT 0 AFTER is_active',
  'SELECT 1'
);
PREPARE moderation_strikes_statement FROM @moderation_strikes_sql;
EXECUTE moderation_strikes_statement;
DEALLOCATE PREPARE moderation_strikes_statement;
