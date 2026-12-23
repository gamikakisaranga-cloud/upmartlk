-- Disabled sample seller owns the starter listings; it cannot be used to sign in.
-- Local demo user: demo.user@upmart.lk / Umm1Jh_cxdBODF!7 (role USER).
INSERT IGNORE INTO users (
  full_name, email, phone_number, whatsapp_number, password_hash, role, is_active
) VALUES (
  'UpMart Demo User', 'demo.user@upmart.lk', NULL, NULL,
  '$2a$12$Pg0p/hQTXXc.WBQ7WsGIQeFlPMhJ0pIfFvH5nX9K4C96odtmhj50q', 'USER', TRUE
);

INSERT IGNORE INTO users (
  full_name, email, phone_number, whatsapp_number, password_hash, is_active
) VALUES (
  'UpMart Sample Seller', 'sample-listings@upmart.invalid', NULL, NULL,
  '!DISABLED_SAMPLE_ACCOUNT_NO_LOGIN!', FALSE
);

INSERT IGNORE INTO listings (
  user_id, category_id, subcategory_id, title, slug, description, price,
  item_condition, province, district, city, dynamic_attributes, status,
  show_phone, contact_preference, created_at
)
SELECT u.id, c.id, sc.id, seed.title, seed.slug, seed.description, seed.price,
       seed.item_condition, seed.province, seed.district, seed.city,
       seed.dynamic_attributes, 'ACTIVE', FALSE, 'PHONE',
       CURRENT_TIMESTAMP - INTERVAL seed.age_hours HOUR
FROM (
  SELECT 'vehicles' AS category_slug, 'cars' AS subcategory_slug,
    'Toyota Aqua G Grade · 2017' AS title, 'sample-toyota-aqua-2017' AS slug,
    'Well-maintained hybrid hatchback with reverse camera and smart key. Available for viewing in Nugegoda.' AS description,
    7850000.00 AS price, 'GOOD' AS item_condition, 'Western' AS province,
    'Colombo' AS district, 'Nugegoda' AS city,
    JSON_OBJECT('make','Toyota','model','Aqua','year',2017,'mileage_km',68000,'fuel','Hybrid','transmission','Automatic') AS dynamic_attributes,
    1 AS age_hours,
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=85' AS image_url
  UNION ALL SELECT 'rental-services', 'rent-a-car',
    'Toyota Axio available for rent', 'sample-rent-a-car-colombo',
    'Comfortable, air-conditioned sedan available for daily or weekly rental around Colombo. Contact for availability.',
    12500.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Colombo 03',
    JSON_OBJECT('make','Toyota','model','Axio','rental_period','Daily'), 2,
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'property', 'houses-for-rent',
    'Modern family house for rent in Kottawa', 'sample-house-rent-kottawa',
    'Bright family home with three bedrooms, two bathrooms and parking. Convenient access to the main road.',
    85000.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Kottawa',
    JSON_OBJECT('bedrooms',3,'bathrooms',2,'rental_period','Monthly'), 3,
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'electronics', 'mobile-phones',
    'Apple iPhone 15 · 128GB', 'sample-iphone-15-128gb',
    'Unlocked iPhone 15 in excellent condition with charging cable and protective case included.',
    189000.00, 'LIKE_NEW', 'Western', 'Colombo', 'Colombo 03',
    JSON_OBJECT('brand','Apple','model','iPhone 15','storage','128GB'), 4,
    'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'home-living', 'furniture',
    'Minimalist three-seater sofa', 'sample-three-seater-sofa',
    'Comfortable modern sofa in excellent condition. Clean upholstery and sturdy frame; available for pickup.',
    79500.00, 'LIKE_NEW', 'Western', 'Colombo', 'Rajagiriya',
    JSON_OBJECT('material','Fabric'), 5,
    'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'fashion', 'bags',
    'Handcrafted leather shoulder bag', 'sample-leather-shoulder-bag',
    'New handcrafted shoulder bag made by a local artisan. A practical everyday size with a lined interior.',
    12500.00, 'NEW', 'Western', 'Colombo', 'Colombo 07',
    JSON_OBJECT('material','Leather'), 6,
    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'jobs', 'full-time-jobs',
    'Customer support assistant · full-time', 'sample-customer-support-job',
    'Full-time customer support role for a friendly, organised communicator. Training provided; send your CV to apply.',
    95000.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Colombo 05',
    JSON_OBJECT('employment_type','Full-time'), 7,
    'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'services', 'cleaning',
    'Trusted home cleaning service', 'sample-home-cleaning-service',
    'Reliable home cleaning for apartments and houses in Colombo. One-time and regular appointments available.',
    8500.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Dehiwala',
    JSON_OBJECT(), 8,
    'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'pets-animals', 'cats',
    'Friendly kittens looking for a loving home', 'sample-kittens-adoption',
    'Healthy, playful kittens are looking for caring homes. Please contact us to learn more about adoption.',
    NULL, 'NOT_APPLICABLE', 'Central', 'Kandy', 'Kandy',
    JSON_OBJECT(), 9,
    'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'agriculture', 'seeds-plants',
    'Fruit tree seedlings · islandwide delivery', 'sample-fruit-tree-seedlings',
    'Healthy fruit tree seedlings grown at our nursery. Several varieties available with delivery options.',
    1200.00, 'NEW', 'Central', 'Kandy', 'Peradeniya',
    JSON_OBJECT(), 10,
    'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'business-industry', 'office-equipment',
    'Commercial espresso machine', 'sample-commercial-espresso-machine',
    'Commercial espresso machine suitable for a cafe or restaurant. Well maintained and ready to use.',
    285000.00, 'GOOD', 'Western', 'Gampaha', 'Wattala',
    JSON_OBJECT('equipment_type','Espresso machine'), 11,
    'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'education', 'tuition',
    'English tuition for O/L students', 'sample-english-tuition',
    'Friendly English tuition for O/L students, with individual guidance and focused exam preparation.',
    2500.00, 'NOT_APPLICABLE', 'Western', 'Colombo', 'Colombo',
    JSON_OBJECT(), 12,
    'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'hobbies-sports', 'musical-instruments',
    'Acoustic guitar with carry case', 'sample-acoustic-guitar',
    'Great starter acoustic guitar in good condition. Includes a padded carry case and spare strings.',
    32000.00, 'GOOD', 'Western', 'Gampaha', 'Negombo',
    JSON_OBJECT('instrument','Acoustic guitar'), 13,
    'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'wedding-events', 'event-photography',
    'Wedding photography packages', 'sample-wedding-photography',
    'Wedding photography packages with pre-event consultation and edited digital photos. Ask about available dates.',
    85000.00, 'NOT_APPLICABLE', 'Southern', 'Galle', 'Galle',
    JSON_OBJECT(), 14,
    'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'travel-accommodation', 'villas',
    'Relaxing beach villa in Unawatuna', 'sample-beach-villa-unawatuna',
    'Relaxing holiday villa close to the beach, with comfortable rooms and space for families or small groups.',
    18000.00, 'NOT_APPLICABLE', 'Southern', 'Galle', 'Unawatuna',
    JSON_OBJECT('accommodation_type','Villa'), 15,
    'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=85'
  UNION ALL SELECT 'other', 'free-items',
    'Free books for collection', 'sample-free-books',
    'A selection of gently used books available free for collection. Please message to arrange a convenient time.',
    0.00, 'GOOD', 'Western', 'Colombo', 'Maharagama',
    JSON_OBJECT(), 16,
    'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=85'
) AS seed
JOIN categories c ON c.slug = seed.category_slug AND c.is_active = TRUE
JOIN subcategories sc ON sc.category_id = c.id
  AND sc.slug = seed.subcategory_slug AND sc.is_active = TRUE
JOIN users u ON u.email = 'sample-listings@upmart.invalid';

INSERT INTO listing_images (listing_id, image_url, alt_text, display_order, is_cover)
SELECT l.id, seed.image_url, seed.title, 0, TRUE
FROM (
  SELECT 'sample-toyota-aqua-2017' AS slug, 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=85' AS image_url, 'Toyota Aqua G Grade · 2017' AS title
  UNION ALL SELECT 'sample-rent-a-car-colombo', 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85', 'Toyota Axio available for rent'
  UNION ALL SELECT 'sample-house-rent-kottawa', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85', 'Modern family house for rent in Kottawa'
  UNION ALL SELECT 'sample-iphone-15-128gb', 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=85', 'Apple iPhone 15 · 128GB'
  UNION ALL SELECT 'sample-three-seater-sofa', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85', 'Minimalist three-seater sofa'
  UNION ALL SELECT 'sample-leather-shoulder-bag', 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85', 'Handcrafted leather shoulder bag'
  UNION ALL SELECT 'sample-customer-support-job', 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85', 'Customer support assistant · full-time'
  UNION ALL SELECT 'sample-home-cleaning-service', 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85', 'Trusted home cleaning service'
  UNION ALL SELECT 'sample-kittens-adoption', 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=85', 'Friendly kittens looking for a loving home'
  UNION ALL SELECT 'sample-fruit-tree-seedlings', 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85', 'Fruit tree seedlings · islandwide delivery'
  UNION ALL SELECT 'sample-commercial-espresso-machine', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', 'Commercial espresso machine'
  UNION ALL SELECT 'sample-english-tuition', 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85', 'English tuition for O/L students'
  UNION ALL SELECT 'sample-acoustic-guitar', 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=900&q=85', 'Acoustic guitar with carry case'
  UNION ALL SELECT 'sample-wedding-photography', 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=85', 'Wedding photography packages'
  UNION ALL SELECT 'sample-beach-villa-unawatuna', 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=85', 'Relaxing beach villa in Unawatuna'
  UNION ALL SELECT 'sample-free-books', 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=85', 'Free books for collection'
) AS seed
JOIN listings l ON l.slug = seed.slug
WHERE NOT EXISTS (
  SELECT 1 FROM listing_images existing
  WHERE existing.listing_id = l.id AND existing.image_url = seed.image_url
);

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
WHERE l.slug LIKE 'sample-%'
  AND JSON_TYPE(l.dynamic_attributes) = 'OBJECT';
