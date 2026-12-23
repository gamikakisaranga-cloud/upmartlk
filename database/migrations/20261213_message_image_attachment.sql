SET @message_image_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'messages'
    AND column_name = 'image_url'
);

SET @message_image_column_ddl = IF(
  @message_image_column_exists = 0,
  'ALTER TABLE messages ADD COLUMN image_url VARCHAR(2048) NULL AFTER body',
  'SELECT 1'
);

PREPARE message_image_column_statement FROM @message_image_column_ddl;
EXECUTE message_image_column_statement;
DEALLOCATE PREPARE message_image_column_statement;
