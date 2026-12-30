-- DESTRUCTIVE FRESH INSTALL: this drops the entire upmart database and all of its data.
-- Back up existing data before running this file. Never use it for an in-place upgrade.
-- Creates the complete schema, starter categories, sample listings, and a local demo user.
-- Demo user credentials are for local development only; change or remove before deployment.
DROP DATABASE IF EXISTS upmart;

-- UpMart.lk standalone MySQL database schema
-- Compatible with MySQL 8.0+
-- Import this file in phpMyAdmin or run: mysql -u root -p < database/fresh-install.sql
-- This file uses MySQL directly. It does not require Prisma or another ORM.

CREATE DATABASE IF NOT EXISTS upmart
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE upmart;

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ---------------------------------------------------------------------------
-- USERS
-- Store only a secure password hash; never store plaintext passwords.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone_number VARCHAR(25) NULL,
  whatsapp_number VARCHAR(25) NULL,
  profile_province VARCHAR(100) NULL,
  profile_district VARCHAR(100) NULL,
  profile_city VARCHAR(120) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  image_moderation_strikes INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_phone_number (phone_number),
  KEY idx_users_role_created (role, created_at),
  KEY idx_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- CATEGORIES
-- Top-level discovery categories such as Vehicles or Property.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  icon VARCHAR(80) NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug),
  KEY idx_categories_active_order (is_active, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- SUBCATEGORIES
-- attribute_schema is JSON describing the dynamic fields for this category.
-- Example: [{"key":"make","label":"Make","type":"text","required":true}]
-- Validate submitted values against this schema in the application/API layer.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subcategories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(140) NOT NULL,
  description VARCHAR(500) NULL,
  attribute_schema JSON NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subcategories_category_name (category_id, name),
  UNIQUE KEY uq_subcategories_slug (slug),
  -- Composite key lets listings enforce that the subcategory belongs to its category.
  UNIQUE KEY uq_subcategories_id_category (id, category_id),
  KEY idx_subcategories_category_active (category_id, is_active, display_order),
  CONSTRAINT fk_subcategories_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- LISTINGS
-- All ads are free. New submissions can be set directly to ACTIVE as requested.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS listings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  subcategory_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  description MEDIUMTEXT NOT NULL,
  price DECIMAL(15,2) NULL,
  is_negotiable BOOLEAN NOT NULL DEFAULT FALSE,
  item_condition ENUM('NEW', 'LIKE_NEW', 'USED', 'BRAND_NEW', 'GOOD', 'FAIR', 'FOR_PARTS', 'NOT_APPLICABLE') NOT NULL DEFAULT 'NOT_APPLICABLE',
  province VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  city VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(30) NULL,
  latitude DECIMAL(10,8) NULL,
  longitude DECIMAL(11,8) NULL,
  dynamic_attributes JSON NULL,
  status ENUM('ACTIVE', 'PENDING', 'SOLD') NOT NULL DEFAULT 'ACTIVE',
  views_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  show_phone BOOLEAN NOT NULL DEFAULT TRUE,
  contact_preference ENUM('PHONE', 'WHATSAPP', 'BOTH') NOT NULL DEFAULT 'BOTH',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  expires_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_listings_slug (slug),
  KEY idx_listings_status_created (status, created_at),
  KEY idx_listings_category_status_created (category_id, status, created_at),
  KEY idx_listings_subcategory_status_created (subcategory_id, status, created_at),
  KEY idx_listings_district_city_status (district, city, status),
  KEY idx_listings_province_status (province, status),
  KEY idx_listings_price_status (price, status),
  KEY idx_listings_user_status_created (user_id, status, created_at),
  KEY idx_listings_condition (item_condition, status),
  FULLTEXT KEY ft_listings_title_description (title, description),
  CONSTRAINT fk_listings_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_listings_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_listings_subcategory_category
    FOREIGN KEY (subcategory_id, category_id) REFERENCES subcategories(id, category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_listings_latitude
    CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  CONSTRAINT chk_listings_longitude
    CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  CONSTRAINT chk_listings_price_nonnegative
    CHECK (price IS NULL OR price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- LISTING DEVICE VIEWS
-- Count each browser/device once per listing.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS listing_device_views (
  listing_id BIGINT UNSIGNED NOT NULL,
  device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (listing_id, device_id),
  CONSTRAINT fk_listing_device_views_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- LISTING IMAGES
-- Store image URLs/paths here. In production, keep image files in durable object
-- storage and store their URLs here; do not rely on an application temp folder.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS listing_images (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  listing_id BIGINT UNSIGNED NOT NULL,
  image_url VARCHAR(2048) NOT NULL,
  alt_text VARCHAR(255) NULL,
  display_order INT UNSIGNED NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_listing_images_listing_order (listing_id, display_order),
  KEY idx_listing_images_cover (listing_id, is_cover),
  CONSTRAINT fk_listing_images_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- SAVED LISTINGS / FAVORITES
-- A user can save a listing once; deleting a user/listing removes the relation.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS saved_listings (
  user_id BIGINT UNSIGNED NOT NULL,
  listing_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, listing_id),
  KEY idx_saved_listings_listing (listing_id, created_at),
  CONSTRAINT fk_saved_listings_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_saved_listings_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- SEARCHABLE LISTING ATTRIBUTES
-- Frequently filtered attribute values are indexed outside the JSON document.
-- The JSON field remains the canonical payload for display and less common data.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- OPTIONAL STARTER DATA
-- Safe to re-run because slugs are unique and inserts ignore existing slugs.
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO categories (name, slug, description, icon, display_order) VALUES
  ('Vehicles', 'vehicles', 'Cars, motorcycles, commercial vehicles, parts and more', 'car-front', 1),
  ('Rental Services', 'rental-services', 'Cars, equipment and other rental services', 'key-round', 2),
  ('Property', 'property', 'Houses, apartments, land, commercial property, rooms and rentals', 'house', 3),
  ('Electronics', 'electronics', 'Phones, computers, TVs, cameras, gaming, audio and accessories', 'smartphone', 4),
  ('Home & Garden', 'home-living', 'Furniture, appliances, kitchen equipment, décor and gardening', 'sofa', 5),
  ('Fashion', 'fashion', 'Clothing, shoes, bags, watches, jewellery and accessories', 'shirt', 6),
  ('Jobs', 'jobs', 'Full-time, part-time, freelance, remote and internship opportunities', 'briefcase-business', 7),
  ('Services', 'services', 'Construction, repairs, transport, tuition and professional services', 'wrench', 8),
  ('Pets & Animals', 'pets-animals', 'Pets, farm animals and pet accessories', 'paw-print', 9),
  ('Agriculture', 'agriculture', 'Land, seeds, plants, equipment, livestock and produce', 'wheat', 10),
  ('Business & Industry', 'business-industry', 'Machinery, office equipment, wholesale and business opportunities', 'building-2', 11),
  ('Education', 'education', 'Books, courses, tuition, training and educational equipment', 'graduation-cap', 12),
  ('Hobbies & Sports', 'hobbies-sports', 'Instruments, sports equipment, toys, games and collectibles', 'trophy', 13),
  ('Wedding & Events', 'wedding-events', 'Wedding attire, photography, catering, venues and event services', 'party-popper', 14),
  ('Travel & Accommodation', 'travel-accommodation', 'Hotels, guesthouses, villas, tours and travel services', 'plane', 15),
  ('Other', 'other', 'Miscellaneous, free items and other advertisements', 'package', 16);

INSERT IGNORE INTO subcategories (category_id, name, slug, description, attribute_schema, display_order)
SELECT c.id, seed.name, seed.slug, seed.description, seed.attribute_schema, seed.display_order
FROM categories c
JOIN (
  SELECT 'vehicles' AS category_slug, 'Cars' AS name, 'cars' AS slug,
    'Cars for sale' AS description,
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',TRUE),
      JSON_OBJECT('key','model','label','Model','type','text','required',TRUE),
      JSON_OBJECT('key','year','label','Year','type','number','required',TRUE),
      JSON_OBJECT('key','mileage_km','label','Mileage (km)','type','number','required',FALSE),
      JSON_OBJECT('key','fuel','label','Fuel','type','select','options',JSON_ARRAY('Petrol','Diesel','Hybrid','Electric','Other'),'required',FALSE),
      JSON_OBJECT('key','transmission','label','Transmission','type','select','options',JSON_ARRAY('Manual','Automatic','Other'),'required',FALSE),
      JSON_OBJECT('key','vehicle_type','label','Vehicle type','type','select','options',JSON_ARRAY('SUV','Crossover','Sedan','Hatchback','Wagon','Coupe','Pickup','Other'),'required',FALSE),
      JSON_OBJECT('key','engine_cc','label','Engine capacity (cc)','type','number','required',FALSE)
    ) AS attribute_schema, 1 AS display_order
  UNION ALL
  SELECT 'vehicles', 'Motorcycles', 'motorcycles', 'Motorcycles and scooters',
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',TRUE),
      JSON_OBJECT('key','model','label','Model','type','text','required',TRUE),
      JSON_OBJECT('key','year','label','Year','type','number','required',FALSE),
      JSON_OBJECT('key','engine_cc','label','Engine capacity (cc)','type','number','required',FALSE),
      JSON_OBJECT('key','mileage_km','label','Mileage (km)','type','number','required',FALSE)
    ), 2
  UNION ALL
  SELECT 'vehicles', 'Three Wheelers', 'three-wheelers', 'Three-wheelers for sale',
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',TRUE),
      JSON_OBJECT('key','model','label','Model','type','text','required',TRUE),
      JSON_OBJECT('key','year','label','Year','type','number','required',FALSE),
      JSON_OBJECT('key','fuel','label','Fuel','type','select','options',JSON_ARRAY('Petrol','Other'),'required',FALSE)
    ), 3
  UNION ALL
  SELECT 'vehicles', 'Vans & Buses', 'vans-buses', 'Passenger and commercial vans and buses',
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','year','label','Year','type','number','required',FALSE),
      JSON_OBJECT('key','mileage_km','label','Mileage (km)','type','number','required',FALSE),
      JSON_OBJECT('key','fuel','label','Fuel','type','select','options',JSON_ARRAY('Petrol','Diesel','Hybrid','Electric','Other'),'required',FALSE)
    ), 4
  UNION ALL
  SELECT 'vehicles', 'Trucks', 'trucks', 'Trucks and heavy vehicles',
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','year','label','Year','type','number','required',FALSE),
      JSON_OBJECT('key','mileage_km','label','Mileage (km)','type','number','required',FALSE)
    ), 5
  UNION ALL
  SELECT 'vehicles', 'Other Vehicles', 'other-vehicles', 'Other vehicles and transport',
    JSON_ARRAY(
      JSON_OBJECT('key','make','label','Make','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','year','label','Year','type','number','required',FALSE)
    ), 6
  UNION ALL
  SELECT 'property', 'Houses for Sale', 'houses-for-sale', 'Residential houses for sale',
    JSON_ARRAY(
      JSON_OBJECT('key','land_size','label','Land size','type','text','required',FALSE),
      JSON_OBJECT('key','bedrooms','label','Bedrooms','type','number','required',FALSE),
      JSON_OBJECT('key','bathrooms','label','Bathrooms','type','number','required',FALSE),
      JSON_OBJECT('key','floor_area','label','Floor area','type','text','required',FALSE)
    ), 1
  UNION ALL
  SELECT 'property', 'Houses for Rent', 'houses-for-rent', 'Houses available for rent',
    JSON_ARRAY(
      JSON_OBJECT('key','land_size','label','Land size','type','text','required',FALSE),
      JSON_OBJECT('key','bedrooms','label','Bedrooms','type','number','required',FALSE),
      JSON_OBJECT('key','bathrooms','label','Bathrooms','type','number','required',FALSE),
      JSON_OBJECT('key','rental_period','label','Rental period','type','select','options',JSON_ARRAY('Monthly','Weekly','Daily'),'required',FALSE)
    ), 2
  UNION ALL
  SELECT 'property', 'Land', 'land', 'Bare land and property plots',
    JSON_ARRAY(
      JSON_OBJECT('key','land_size','label','Land size','type','number','required',TRUE,'min',0.01),
      JSON_OBJECT('key','land_size_unit','label','Land size unit','type','select','options',JSON_ARRAY('Perch','Sqft'),'required',TRUE),
      JSON_OBJECT('key','land_type','label','Land type','type','select','options',JSON_ARRAY('Residential','Commercial','Agricultural','Other'),'required',FALSE),
      JSON_OBJECT('key','road_access','label','Road access','type','select','options',JSON_ARRAY('Yes','No'),'required',FALSE)
    ), 3
  UNION ALL
  SELECT 'property', 'Apartments', 'apartments', 'Apartments for sale or rent',
    JSON_ARRAY(
      JSON_OBJECT('key','bedrooms','label','Bedrooms','type','number','required',FALSE),
      JSON_OBJECT('key','bathrooms','label','Bathrooms','type','number','required',FALSE),
      JSON_OBJECT('key','floor_area','label','Floor area','type','number','required',FALSE),
      JSON_OBJECT('key','furnishing','label','Furnishing','type','select','options',JSON_ARRAY('Furnished','Semi-furnished','Unfurnished'),'required',FALSE)
    ), 4
  UNION ALL
  SELECT 'property', 'Commercial Property', 'commercial-property', 'Commercial buildings and property',
    JSON_ARRAY(
      JSON_OBJECT('key','floor_area','label','Floor area','type','number','required',FALSE),
      JSON_OBJECT('key','land_size','label','Land size','type','number','required',FALSE)
    ), 5
  UNION ALL
  SELECT 'electronics', 'Mobile Phones', 'mobile-phones', 'Smartphones and mobile phones',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',TRUE),
      JSON_OBJECT('key','model','label','Model','type','text','required',TRUE),
      JSON_OBJECT('key','storage','label','Storage','type','text','required',FALSE),
      JSON_OBJECT('key','warranty','label','Warranty','type','select','options',JSON_ARRAY('Yes','No'),'required',FALSE)
    ), 1
  UNION ALL
  SELECT 'electronics', 'Computers', 'computers', 'Desktop computers and laptops',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','processor','label','Processor','type','text','required',FALSE),
      JSON_OBJECT('key','ram','label','RAM','type','text','required',FALSE),
      JSON_OBJECT('key','storage','label','Storage','type','text','required',FALSE)
    ), 2
  UNION ALL
  SELECT 'electronics', 'Televisions & Audio', 'tv-audio', 'Televisions, speakers and audio equipment',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','screenSize','label','Screen size','type','number','required',FALSE)
    ), 3
  UNION ALL
  SELECT 'electronics', 'Cameras', 'cameras', 'Cameras and photography equipment',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','condition','label','Condition','type','select','options',JSON_ARRAY('New','Like new','Good','Fair'),'required',FALSE)
    ), 4
  UNION ALL
  SELECT 'electronics', 'Gaming', 'gaming', 'Consoles, games and accessories',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','storage','label','Storage','type','text','required',FALSE)
    ), 5
  UNION ALL
  SELECT 'home-living', 'Furniture', 'furniture', 'Furniture for every room',
    JSON_ARRAY(
      JSON_OBJECT('key','material','label','Material','type','text','required',FALSE),
      JSON_OBJECT('key','dimensions','label','Dimensions','type','text','required',FALSE)
    ), 1
  UNION ALL
  SELECT 'home-living', 'Home Appliances', 'home-appliances', 'Appliances for home use',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','model','label','Model','type','text','required',FALSE),
      JSON_OBJECT('key','warranty','label','Warranty','type','select','options',JSON_ARRAY('Yes','No'),'required',FALSE)
    ), 2
  UNION ALL
  SELECT 'home-living', 'Garden & Outdoor', 'garden-outdoor', 'Garden and outdoor products',
    JSON_ARRAY(
      JSON_OBJECT('key','brand','label','Brand','type','text','required',FALSE),
      JSON_OBJECT('key','material','label','Material','type','text','required',FALSE)
    ), 3
) AS seed ON seed.category_slug = c.slug;


-- Seed remaining category subcategories.
INSERT IGNORE INTO subcategories (category_id, name, slug, description, attribute_schema, display_order)
SELECT c.id, seed.name, seed.slug, seed.description, JSON_ARRAY(), seed.display_order
FROM categories c
JOIN (
  SELECT 'vehicles' AS category_slug, 'Heavy Machinery' AS name, 'heavy-machinery' AS slug, 'Construction and agricultural heavy machinery' AS description, 7 AS display_order
  UNION ALL SELECT 'vehicles', 'Boats', 'boats', 'Boats and marine vehicles', 8
  UNION ALL SELECT 'vehicles', 'Vehicle Parts & Accessories', 'vehicle-parts-accessories', 'Parts and accessories for vehicles', 9
  UNION ALL SELECT 'rental-services', 'Rent a Car', 'rent-a-car', 'Cars available for short or long-term rental', 1
  UNION ALL SELECT 'rental-services', 'Equipment Rentals', 'equipment-rentals', 'Equipment available for short or long-term rental', 2
  UNION ALL SELECT 'rental-services', 'Other Rentals', 'other-rentals', 'Other rental services and items', 3
  UNION ALL SELECT 'property', 'Rooms & Annexes', 'rooms-annexes', 'Rooms, annexes and shared accommodation', 6
  UNION ALL SELECT 'electronics', 'Tablets', 'tablets', 'Tablets and e-readers', 6
  UNION ALL SELECT 'electronics', 'TVs', 'tvs', 'Televisions and related equipment', 7
  UNION ALL SELECT 'electronics', 'Cameras', 'cameras', 'Digital cameras and photography equipment', 8
  UNION ALL SELECT 'electronics', 'Audio Equipment', 'audio-equipment', 'Speakers, headphones and audio equipment', 9
  UNION ALL SELECT 'electronics', 'Accessories', 'electronics-accessories', 'Accessories and parts for electronic devices', 10
  UNION ALL SELECT 'home-living', 'Kitchen Equipment', 'kitchen-equipment', 'Kitchen appliances, cookware and equipment', 4
  UNION ALL SELECT 'home-living', 'Home Décor', 'home-decor', 'Decorative items and home accessories', 5
  UNION ALL SELECT 'home-living', 'Gardening Equipment & Tools', 'gardening-tools', 'Gardening equipment, tools and supplies', 6
  UNION ALL SELECT 'fashion', 'Men’s Clothing', 'mens-clothing', 'Clothing and accessories for men', 1
  UNION ALL SELECT 'fashion', 'Women’s Clothing', 'womens-clothing', 'Clothing and accessories for women', 2
  UNION ALL SELECT 'fashion', 'Children’s Clothing', 'childrens-clothing', 'Clothing and accessories for children', 3
  UNION ALL SELECT 'fashion', 'Shoes', 'fashion-shoes', 'Shoes for all ages', 4
  UNION ALL SELECT 'fashion', 'Bags', 'bags', 'Handbags, backpacks and luggage', 5
  UNION ALL SELECT 'fashion', 'Watches', 'watches', 'Watches and timepieces', 6
  UNION ALL SELECT 'fashion', 'Jewellery', 'jewellery', 'Jewellery and ornaments', 7
  UNION ALL SELECT 'fashion', 'Fashion Accessories', 'fashion-accessories', 'Belts, sunglasses and fashion accessories', 8
  UNION ALL SELECT 'jobs', 'Full-time Jobs', 'full-time-jobs', 'Full-time employment opportunities', 1
  UNION ALL SELECT 'jobs', 'Part-time Jobs', 'part-time-jobs', 'Part-time employment opportunities', 2
  UNION ALL SELECT 'jobs', 'Freelance & Remote', 'freelance-remote', 'Freelance and remote job opportunities', 3
  UNION ALL SELECT 'jobs', 'Internships', 'internships', 'Internships and trainee opportunities', 4
  UNION ALL SELECT 'jobs', 'Job Vacancies', 'job-vacancies', 'Other advertised job vacancies', 5
  UNION ALL SELECT 'services', 'Construction', 'construction', 'Construction and building services', 1
  UNION ALL SELECT 'services', 'Electrical', 'electrical', 'Electrical installation and repair services', 2
  UNION ALL SELECT 'services', 'Plumbing', 'plumbing', 'Plumbing and pipe repair services', 3
  UNION ALL SELECT 'services', 'Cleaning', 'cleaning', 'Home and commercial cleaning services', 4
  UNION ALL SELECT 'services', 'Photography', 'photography', 'Photography and videography services', 5
  UNION ALL SELECT 'services', 'Transport', 'transport', 'Transport and delivery services', 6
  UNION ALL SELECT 'services', 'Repairs', 'repairs', 'Repair and maintenance services', 7
  UNION ALL SELECT 'services', 'IT Services', 'it-services', 'IT support, web and technology services', 8
  UNION ALL SELECT 'services', 'Tuition', 'tuition', 'Private tuition and teaching services', 9
  UNION ALL SELECT 'services', 'Professional Services', 'professional-services', 'Business and professional services', 10
  UNION ALL SELECT 'pets-animals', 'Dogs', 'dogs', 'Dogs and puppies', 1
  UNION ALL SELECT 'pets-animals', 'Cats', 'cats', 'Cats and kittens', 2
  UNION ALL SELECT 'pets-animals', 'Birds', 'birds', 'Pet and domestic birds', 3
  UNION ALL SELECT 'pets-animals', 'Fish', 'fish', 'Aquarium fish and supplies', 4
  UNION ALL SELECT 'pets-animals', 'Farm Animals', 'farm-animals', 'Livestock and farm animals', 5
  UNION ALL SELECT 'pets-animals', 'Pet Accessories', 'pet-accessories', 'Pet food, accessories and supplies', 6
  UNION ALL SELECT 'agriculture', 'Agricultural Land', 'agricultural-land', 'Land for farming and agriculture', 1
  UNION ALL SELECT 'agriculture', 'Seeds & Plants', 'seeds-plants', 'Seeds, plants and nursery products', 2
  UNION ALL SELECT 'agriculture', 'Farming Equipment', 'farming-equipment', 'Farm machinery, tools and equipment', 3
  UNION ALL SELECT 'agriculture', 'Livestock', 'livestock', 'Livestock and farm animals', 4
  UNION ALL SELECT 'agriculture', 'Agricultural Products', 'agricultural-products', 'Crops, produce and agricultural products', 5
  UNION ALL SELECT 'business-industry', 'Machinery', 'business-machinery', 'Commercial and industrial machinery', 1
  UNION ALL SELECT 'business-industry', 'Industrial Equipment', 'industrial-equipment', 'Industrial tools and equipment', 2
  UNION ALL SELECT 'business-industry', 'Office Equipment', 'office-equipment', 'Office furniture and equipment', 3
  UNION ALL SELECT 'business-industry', 'Commercial Property', 'business-commercial-property', 'Commercial premises and property', 4
  UNION ALL SELECT 'business-industry', 'Wholesale Products', 'wholesale-products', 'Products offered in wholesale quantities', 5
  UNION ALL SELECT 'business-industry', 'Business Opportunities', 'business-opportunities', 'Business opportunities and franchises', 6
  UNION ALL SELECT 'education', 'Books', 'books', 'School, university and other books', 1
  UNION ALL SELECT 'education', 'Courses & Training', 'courses-training', 'Courses, training and educational programmes', 2
  UNION ALL SELECT 'education', 'Tuition', 'education-tuition', 'Tuition classes and tutoring', 3
  UNION ALL SELECT 'education', 'Educational Equipment', 'educational-equipment', 'Learning and educational equipment', 4
  UNION ALL SELECT 'hobbies-sports', 'Musical Instruments', 'musical-instruments', 'Musical instruments and accessories', 1
  UNION ALL SELECT 'hobbies-sports', 'Sports Equipment', 'sports-equipment', 'Sports gear and fitness equipment', 2
  UNION ALL SELECT 'hobbies-sports', 'Toys & Games', 'toys-games', 'Toys, board games and video games', 3
  UNION ALL SELECT 'hobbies-sports', 'Collectibles', 'collectibles', 'Collectibles, memorabilia and antiques', 4
  UNION ALL SELECT 'wedding-events', 'Wedding Dresses', 'wedding-dresses', 'Wedding dresses and attire', 1
  UNION ALL SELECT 'wedding-events', 'Photography', 'event-photography', 'Wedding and event photography', 2
  UNION ALL SELECT 'wedding-events', 'Decorations', 'event-decorations', 'Wedding and event decorations', 3
  UNION ALL SELECT 'wedding-events', 'Catering', 'catering', 'Catering and food services for events', 4
  UNION ALL SELECT 'wedding-events', 'Venues', 'event-venues', 'Wedding and event venues', 5
  UNION ALL SELECT 'wedding-events', 'Event Services', 'event-services', 'Planning and services for events', 6
  UNION ALL SELECT 'travel-accommodation', 'Hotels & Guesthouses', 'hotels-guesthouses', 'Hotels, guesthouses and rooms', 1
  UNION ALL SELECT 'travel-accommodation', 'Villas', 'villas', 'Villas and holiday homes', 2
  UNION ALL SELECT 'travel-accommodation', 'Tours', 'tours', 'Tours and guided experiences', 3
  UNION ALL SELECT 'travel-accommodation', 'Travel Services', 'travel-services', 'Travel planning and transport services', 4
  UNION ALL SELECT 'other', 'Free Items', 'free-items', 'Items offered free of charge', 1
  UNION ALL SELECT 'other', 'Miscellaneous', 'miscellaneous', 'Miscellaneous items and advertisements', 2
) AS seed ON seed.category_slug = c.slug;

-- Seed sample listings and their disabled demo seller.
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


-- End of UpMart.lk standalone MySQL schema.
