-- Refresh expired starter samples so every active category remains populated in
-- local/demo databases. These belong to the disabled sample seller account.
UPDATE listings l
JOIN users u ON u.id = l.user_id AND u.email = 'sample-listings@upmart.invalid'
SET l.status = 'ACTIVE',
    l.created_at = CURRENT_TIMESTAMP,
    l.expires_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 MONTH)
WHERE l.slug LIKE 'sample-%'
  AND (l.expires_at IS NULL OR l.expires_at <= CURRENT_TIMESTAMP);

INSERT IGNORE INTO listings (
  user_id, category_id, subcategory_id, title, slug, description, price,
  item_condition, province, district, city, dynamic_attributes, status,
  show_phone, contact_preference, created_at, expires_at
)
SELECT u.id, c.id, sc.id,
       'English tuition for O/L students', 'sample-english-tuition',
       'Friendly English tuition for O/L students, with individual guidance and focused exam preparation.',
       2500.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Colombo',
       JSON_OBJECT(), 'ACTIVE', FALSE, 'PHONE', CURRENT_TIMESTAMP,
       DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 MONTH)
FROM users u
JOIN categories c ON c.slug = 'education' AND c.is_active = TRUE
JOIN subcategories sc ON sc.category_id = c.id AND sc.slug = 'education-tuition' AND sc.is_active = TRUE
WHERE u.email = 'sample-listings@upmart.invalid';

INSERT INTO listing_images (listing_id, image_url, alt_text, display_order, is_cover)
SELECT l.id,
       'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85',
       l.title, 0, TRUE
FROM listings l
JOIN users u ON u.id = l.user_id AND u.email = 'sample-listings@upmart.invalid'
WHERE l.slug = 'sample-english-tuition'
  AND NOT EXISTS (
    SELECT 1 FROM listing_images image
    WHERE image.listing_id = l.id
      AND image.image_url = 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85'
  );
