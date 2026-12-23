INSERT INTO categories (name, slug, description, icon, display_order) VALUES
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
  ('Other', 'other', 'Miscellaneous, free items and other advertisements', 'package', 16)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  icon = VALUES(icon),
  display_order = VALUES(display_order),
  is_active = TRUE;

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
