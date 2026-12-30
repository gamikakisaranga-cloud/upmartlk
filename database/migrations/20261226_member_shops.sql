CREATE TABLE IF NOT EXISTS member_shops (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  slug VARCHAR(180) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(160) NOT NULL,
  contact_phone VARCHAR(30) NOT NULL,
  whatsapp_number VARCHAR(30) NULL,
  logo_url VARCHAR(255) NULL,
  cover_url VARCHAR(255) NULL,
  opening_hours JSON NOT NULL,
  status ENUM('DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
  views_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  rejection_reason VARCHAR(500) NULL,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_member_shops_user (user_id),
  UNIQUE KEY uq_member_shops_slug (slug),
  KEY idx_member_shops_status_created (status, created_at),
  CONSTRAINT fk_member_shops_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_member_shops_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
