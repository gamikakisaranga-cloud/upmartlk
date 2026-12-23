CREATE TABLE IF NOT EXISTS listing_post_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  listing_id BIGINT UNSIGNED NULL,
  posted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_listing_post_history_listing (listing_id),
  KEY idx_listing_post_history_user_month (user_id, posted_at),
  CONSTRAINT fk_listing_post_history_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_listing_post_history_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO listing_post_history (user_id, listing_id, posted_at)
SELECT user_id, id, created_at FROM listings;

UPDATE listings
SET expires_at = DATE_ADD(created_at, INTERVAL 1 MONTH)
WHERE expires_at IS NULL;

SET @listings_expires_index_exists = (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'listings'
    AND index_name = 'idx_listings_expires_at'
);

SET @listings_expires_index_ddl = IF(
  @listings_expires_index_exists = 0,
  'ALTER TABLE listings ADD INDEX idx_listings_expires_at (expires_at)',
  'SELECT 1'
);

PREPARE listings_expires_index_statement FROM @listings_expires_index_ddl;
EXECUTE listings_expires_index_statement;
DEALLOCATE PREPARE listings_expires_index_statement;
