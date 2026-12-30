CREATE TABLE IF NOT EXISTS listing_device_views (
  listing_id BIGINT UNSIGNED NOT NULL,
  device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (listing_id, device_id),
  CONSTRAINT fk_listing_device_views_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
