INSERT INTO categories (name, slug, description, icon, display_order)
VALUES ('Rental Services', 'rental-services', 'Cars, equipment and other rental services', 'key-round', 2)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  icon = VALUES(icon),
  display_order = VALUES(display_order),
  is_active = TRUE;

UPDATE categories
SET display_order = CASE slug
  WHEN 'vehicles' THEN 1
  WHEN 'rental-services' THEN 2
  WHEN 'property' THEN 3
  WHEN 'electronics' THEN 4
  WHEN 'home-living' THEN 5
  WHEN 'fashion' THEN 6
  WHEN 'jobs' THEN 7
  WHEN 'services' THEN 8
  WHEN 'pets-animals' THEN 9
  WHEN 'agriculture' THEN 10
  WHEN 'business-industry' THEN 11
  WHEN 'education' THEN 12
  WHEN 'hobbies-sports' THEN 13
  WHEN 'wedding-events' THEN 14
  WHEN 'travel-accommodation' THEN 15
  WHEN 'other' THEN 16
END
WHERE slug IN (
  'vehicles', 'rental-services', 'property', 'electronics', 'home-living',
  'fashion', 'jobs', 'services', 'pets-animals', 'agriculture',
  'business-industry', 'education', 'hobbies-sports', 'wedding-events',
  'travel-accommodation', 'other'
);

INSERT IGNORE INTO subcategories (category_id, name, slug, description, attribute_schema, display_order)
SELECT c.id, 'Rent a Car', 'rental-car-migration', 'Cars available for short or long-term rental', JSON_ARRAY(), 1
FROM categories c
WHERE c.slug = 'rental-services'
  AND NOT EXISTS (
    SELECT 1 FROM subcategories sc
    WHERE sc.category_id = c.id AND sc.slug = 'rent-a-car'
  );

INSERT IGNORE INTO subcategories (category_id, name, slug, description, attribute_schema, display_order)
SELECT c.id, 'Equipment Rentals', 'equipment-rentals', 'Equipment available for short or long-term rental', JSON_ARRAY(), 2
FROM categories c
WHERE c.slug = 'rental-services';

INSERT IGNORE INTO subcategories (category_id, name, slug, description, attribute_schema, display_order)
SELECT c.id, 'Other Rentals', 'other-rentals', 'Other rental services and items', JSON_ARRAY(), 3
FROM categories c
WHERE c.slug = 'rental-services';

UPDATE listings l
JOIN subcategories old_sc ON old_sc.id = l.subcategory_id AND old_sc.slug = 'rent-a-car'
JOIN categories old_c ON old_c.id = old_sc.category_id AND old_c.slug = 'vehicles'
JOIN subcategories rental_sc ON rental_sc.slug = 'rental-car-migration'
JOIN categories rental_c ON rental_c.id = rental_sc.category_id AND rental_c.slug = 'rental-services'
SET l.category_id = rental_c.id, l.subcategory_id = rental_sc.id;

DELETE old_sc
FROM subcategories old_sc
JOIN categories old_c ON old_c.id = old_sc.category_id AND old_c.slug = 'vehicles'
WHERE old_sc.slug = 'rent-a-car';

UPDATE subcategories
SET slug = 'rent-a-car'
WHERE slug = 'rental-car-migration'
  AND category_id = (SELECT id FROM categories WHERE slug = 'rental-services');
