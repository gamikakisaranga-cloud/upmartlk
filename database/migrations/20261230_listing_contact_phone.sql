SET @listing_contact_phone_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'listings'
    AND column_name = 'contact_phone'
);
SET @listing_contact_phone_sql = IF(
  @listing_contact_phone_column_exists = 0,
  'ALTER TABLE listings ADD COLUMN contact_phone VARCHAR(30) NULL AFTER city',
  'SELECT 1'
);
PREPARE listing_contact_phone_statement FROM @listing_contact_phone_sql;
EXECUTE listing_contact_phone_statement;
DEALLOCATE PREPARE listing_contact_phone_statement;

UPDATE listings l
LEFT JOIN users u ON u.id = l.user_id
SET l.contact_phone = COALESCE(u.whatsapp_number, u.phone_number)
WHERE l.contact_phone IS NULL;
