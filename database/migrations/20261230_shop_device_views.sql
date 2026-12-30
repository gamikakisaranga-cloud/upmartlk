CREATE TABLE IF NOT EXISTS shop_device_views (
  shop_id BIGINT UNSIGNED NOT NULL,
  device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (shop_id, device_id),
  CONSTRAINT fk_shop_device_views_shop
    FOREIGN KEY (shop_id) REFERENCES member_shops(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
