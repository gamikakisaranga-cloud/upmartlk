-- Add indexed values for dynamic listing attributes without changing existing rows.
CREATE TABLE IF NOT EXISTS listing_attribute_values (
  listing_id BIGINT UNSIGNED NOT NULL,
  attribute_key VARCHAR(100) NOT NULL,
  text_value VARCHAR(255) NULL,
  numeric_value DECIMAL(20,4) NULL,
  PRIMARY KEY (listing_id, attribute_key),
  KEY idx_listing_attribute_text (attribute_key, text_value, listing_id),
  KEY idx_listing_attribute_number (attribute_key, numeric_value, listing_id),
  CONSTRAINT fk_listing_attribute_values_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill searchable values from existing listing JSON; repeat runs are safe.
INSERT IGNORE INTO listing_attribute_values (listing_id, attribute_key, text_value, numeric_value)
SELECT l.id,
       attrs.attribute_key,
       LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(
         l.dynamic_attributes, CONCAT('$."', attrs.attribute_key, '"')
       )), 'null'), 255),
       CASE
         WHEN JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes, CONCAT('$."', attrs.attribute_key, '"')))
           REGEXP '^-?[0-9]+([.][0-9]+)?$'
         THEN CAST(JSON_UNQUOTE(JSON_EXTRACT(
           l.dynamic_attributes, CONCAT('$."', attrs.attribute_key, '"')
         )) AS DECIMAL(20,4))
         ELSE NULL
       END
FROM listings l
JOIN JSON_TABLE(
  COALESCE(JSON_KEYS(l.dynamic_attributes), JSON_ARRAY()),
  '$[*]' COLUMNS (attribute_key VARCHAR(100) PATH '$')
) AS attrs
WHERE JSON_TYPE(l.dynamic_attributes) = 'OBJECT';
