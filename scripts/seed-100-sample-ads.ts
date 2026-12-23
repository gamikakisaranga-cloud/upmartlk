import { loadEnvConfig } from '@next/env';
import mysql from 'mysql2/promise';

loadEnvConfig(process.cwd());

type AdTemplate = {
  category: string;
  subcategory: string;
  title: string;
  description: string;
  price: number | null;
  condition: 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR' | 'FOR_PARTS' | 'NOT_APPLICABLE';
  attributes: Record<string, string | number | boolean>;
  image: string;
};

const templates: AdTemplate[] = [
  { category: 'vehicles', subcategory: 'cars', title: 'Toyota Vitz · 2016', description: 'Economical, well-maintained hatchback with a smooth automatic transmission and a clean interior.', price: 6450000, condition: 'GOOD', attributes: { make: 'Toyota', model: 'Vitz', year: 2016, transmission: 'Automatic' }, image: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'motorcycles', title: 'Honda Dio · low mileage', description: 'Reliable scooter in good running condition. Starts easily and is suitable for daily commuting.', price: 485000, condition: 'GOOD', attributes: { make: 'Honda', model: 'Dio' }, image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'three-wheelers', title: 'Bajaj three-wheeler · 2020', description: 'Clean three-wheeler with a tidy interior and regularly serviced engine.', price: 1780000, condition: 'GOOD', attributes: { make: 'Bajaj', year: 2020 }, image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'vans-buses', title: 'Family van · spacious interior', description: 'Comfortable family van with ample seating and luggage space. Viewing by appointment.', price: 8950000, condition: 'GOOD', attributes: { vehicle_type: 'Van' }, image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'trucks', title: 'Light-duty delivery truck', description: 'Practical light-duty truck for local deliveries, with a well-kept cargo area.', price: 6250000, condition: 'GOOD', attributes: { vehicle_type: 'Truck' }, image: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'cars', title: 'Nissan Leaf · electric', description: 'Quiet electric hatchback with a comfortable cabin. Please contact us to arrange an inspection.', price: 7350000, condition: 'LIKE_NEW', attributes: { make: 'Nissan', model: 'Leaf', fuel: 'Electric' }, image: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=900&q=85' },
  { category: 'vehicles', subcategory: 'vehicle-parts-accessories', title: 'Genuine car audio and accessories', description: 'A collection of carefully stored vehicle accessories. Ask for details and compatibility.', price: 18500, condition: 'GOOD', attributes: { item_type: 'Vehicle accessories' }, image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=85' },

  { category: 'rental-services', subcategory: 'rent-a-car', title: 'Air-conditioned sedan for rent', description: 'Comfortable sedan available for daily and weekly hire. Driver option can be arranged.', price: 12000, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Daily', vehicle_type: 'Sedan' }, image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=85' },
  { category: 'rental-services', subcategory: 'equipment-rentals', title: 'Concrete mixer rental', description: 'Concrete mixer available for short-term construction projects. Delivery can be discussed.', price: 4500, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Daily', equipment_type: 'Concrete mixer' }, image: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=900&q=85' },
  { category: 'rental-services', subcategory: 'other-rentals', title: 'Event sound system for hire', description: 'Speaker and microphone package for small gatherings and events. Ask about available dates.', price: 15000, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Per event' }, image: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=85' },
  { category: 'rental-services', subcategory: 'rent-a-car', title: 'Passenger van available for hire', description: 'Spacious van for family outings and group travel. Advance booking is recommended.', price: 18000, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Daily', vehicle_type: 'Van' }, image: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=85' },
  { category: 'rental-services', subcategory: 'equipment-rentals', title: 'Pressure washer rental', description: 'Easy-to-use pressure washer available for home and commercial cleaning jobs.', price: 3500, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Daily' }, image: 'https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?auto=format&fit=crop&w=900&q=85' },
  { category: 'rental-services', subcategory: 'other-rentals', title: 'Camping tent and gear hire', description: 'Camping set with tent and basic outdoor gear available for weekend trips.', price: 5000, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Weekend' }, image: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=900&q=85' },

  { category: 'property', subcategory: 'houses-for-sale', title: 'Three-bedroom family home', description: 'Bright family home with parking and a practical layout, close to schools and shops.', price: 28500000, condition: 'NOT_APPLICABLE', attributes: { bedrooms: 3, bathrooms: 2 }, image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85' },
  { category: 'property', subcategory: 'houses-for-rent', title: 'Sunny house for monthly rent', description: 'Well-kept home with a small garden and convenient access to public transport.', price: 95000, condition: 'NOT_APPLICABLE', attributes: { bedrooms: 3, bathrooms: 1, rental_period: 'Monthly' }, image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85' },
  { category: 'property', subcategory: 'land', title: 'Residential land · 12 perches', description: 'Level residential plot with road access in a peaceful neighbourhood.', price: 720000, condition: 'NOT_APPLICABLE', attributes: { land_size: 12, land_size_unit: 'Perch', land_type: 'Residential', road_access: 'Yes' }, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85' },
  { category: 'property', subcategory: 'apartments', title: 'Modern apartment for sale', description: 'Bright apartment with secure parking and shared facilities. Viewings by appointment.', price: 22500000, condition: 'NOT_APPLICABLE', attributes: { bedrooms: 2, bathrooms: 2 }, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85' },
  { category: 'property', subcategory: 'commercial-property', title: 'Shop space on a busy road', description: 'Versatile commercial unit suitable for a small shop, studio or service business.', price: 125000, condition: 'NOT_APPLICABLE', attributes: { property_type: 'Commercial' }, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85' },
  { category: 'property', subcategory: 'rooms-annexes', title: 'Furnished annex with private entrance', description: 'Neat annex with a private entrance, kitchenette and access to public transport.', price: 38000, condition: 'NOT_APPLICABLE', attributes: { rental_period: 'Monthly' }, image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=85' },

  { category: 'electronics', subcategory: 'mobile-phones', title: 'Samsung Galaxy phone · 256GB', description: 'Unlocked smartphone in very good condition. Includes the original box and charging cable.', price: 145000, condition: 'LIKE_NEW', attributes: { brand: 'Samsung', storage: '256GB' }, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=85' },
  { category: 'electronics', subcategory: 'computers', title: 'Laptop for study and office work', description: 'Fast everyday laptop with a clear display, webcam and included charger.', price: 198000, condition: 'GOOD', attributes: { device_type: 'Laptop' }, image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=85' },
  { category: 'electronics', subcategory: 'tv-audio', title: 'Smart television with remote', description: 'Large-screen smart TV with streaming apps and remote control included.', price: 118000, condition: 'GOOD', attributes: { device_type: 'Smart TV' }, image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=900&q=85' },
  { category: 'electronics', subcategory: 'cameras', title: 'Mirrorless camera with kit lens', description: 'Lightweight camera kit suitable for travel and everyday photography.', price: 245000, condition: 'GOOD', attributes: { camera_type: 'Mirrorless' }, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85' },
  { category: 'electronics', subcategory: 'gaming', title: 'Gaming console with two controllers', description: 'Console bundle with two controllers and a selection of family-friendly games.', price: 165000, condition: 'GOOD', attributes: { device_type: 'Console' }, image: 'https://images.unsplash.com/photo-1486572788966-cfd3df1f5b42?auto=format&fit=crop&w=900&q=85' },
  { category: 'electronics', subcategory: 'audio-equipment', title: 'Bluetooth speaker · portable', description: 'Portable wireless speaker with clear sound and a rechargeable battery.', price: 18500, condition: 'LIKE_NEW', attributes: { device_type: 'Speaker' }, image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85' },

  { category: 'home-living', subcategory: 'furniture', title: 'Solid wood dining table set', description: 'Dining table with four matching chairs. Sturdy and ready for collection.', price: 78000, condition: 'GOOD', attributes: { material: 'Wood', seats: 4 }, image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=900&q=85' },
  { category: 'home-living', subcategory: 'home-appliances', title: 'Energy-saving refrigerator', description: 'Clean, quiet refrigerator with spacious shelves and a separate freezer section.', price: 112000, condition: 'GOOD', attributes: { appliance: 'Refrigerator' }, image: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=900&q=85' },
  { category: 'home-living', subcategory: 'kitchen-equipment', title: 'Compact espresso coffee maker', description: 'Easy-to-use coffee maker for home, with accessories and instructions.', price: 26500, condition: 'LIKE_NEW', attributes: { appliance: 'Coffee maker' }, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85' },
  { category: 'home-living', subcategory: 'home-decor', title: 'Handmade ceramic decor set', description: 'Decorative ceramic pieces made by a local craft studio. Each piece has a unique finish.', price: 9500, condition: 'NEW', attributes: { material: 'Ceramic' }, image: 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=85' },
  { category: 'home-living', subcategory: 'gardening-tools', title: 'Garden tool starter set', description: 'Practical garden tools for home planting and regular garden maintenance.', price: 6800, condition: 'GOOD', attributes: { item_type: 'Garden tools' }, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85' },
  { category: 'home-living', subcategory: 'furniture', title: 'Comfortable three-seater sofa', description: 'Clean, comfortable sofa with neutral upholstery. Available for pickup.', price: 69500, condition: 'LIKE_NEW', attributes: { material: 'Fabric', seats: 3 }, image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85' },

  { category: 'fashion', subcategory: 'mens-clothing', title: 'Casual cotton shirts · new', description: 'Everyday cotton shirts in several sizes. Message for available colours and measurements.', price: 4200, condition: 'NEW', attributes: { material: 'Cotton' }, image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85' },
  { category: 'fashion', subcategory: 'womens-clothing', title: 'Elegant occasion dress', description: 'Beautifully kept occasion dress, worn once. Ask for measurements and more photos.', price: 12500, condition: 'LIKE_NEW', attributes: { clothing_type: 'Dress' }, image: 'https://images.unsplash.com/photo-1539008835657-9e8e9680c956?auto=format&fit=crop&w=900&q=85' },
  { category: 'fashion', subcategory: 'fashion-shoes', title: 'Comfortable everyday sneakers', description: 'Lightweight sneakers in excellent condition. Please confirm the size before ordering.', price: 7800, condition: 'GOOD', attributes: { item_type: 'Sneakers' }, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85' },
  { category: 'fashion', subcategory: 'bags', title: 'Handcrafted leather shoulder bag', description: 'Locally handcrafted bag with a lined interior and adjustable shoulder strap.', price: 13500, condition: 'NEW', attributes: { material: 'Leather' }, image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85' },
  { category: 'fashion', subcategory: 'watches', title: 'Classic everyday wristwatch', description: 'Simple, elegant wristwatch in good working order. Comes with its presentation box.', price: 16500, condition: 'GOOD', attributes: { item_type: 'Wristwatch' }, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85' },
  { category: 'fashion', subcategory: 'jewellery', title: 'Handmade silver pendant', description: 'Locally made pendant with a polished finish. Gift packaging is available.', price: 9800, condition: 'NEW', attributes: { material: 'Silver' }, image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85' },

  { category: 'jobs', subcategory: 'full-time-jobs', title: 'Customer support assistant', description: 'Full-time customer support opening for a friendly, organised communicator. Training provided.', price: 95000, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Full-time' }, image: 'https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=85' },
  { category: 'jobs', subcategory: 'part-time-jobs', title: 'Part-time shop assistant', description: 'Part-time retail role helping customers, arranging shelves and supporting the daily team.', price: 45000, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Part-time' }, image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=900&q=85' },
  { category: 'jobs', subcategory: 'freelance-remote', title: 'Freelance graphic designer', description: 'Seeking a creative designer for flexible project work. Share a portfolio and availability.', price: null, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Freelance' }, image: 'https://images.unsplash.com/photo-1523726491678-bf852e717f6a?auto=format&fit=crop&w=900&q=85' },
  { category: 'jobs', subcategory: 'internships', title: 'Marketing internship opportunity', description: 'Learn campaign planning and social media publishing with a small, supportive team.', price: 30000, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Internship' }, image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=85' },
  { category: 'jobs', subcategory: 'job-vacancies', title: 'Accounts clerk · entry level', description: 'Entry-level accounts vacancy for a careful, motivated person with basic spreadsheet skills.', price: 65000, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Full-time' }, image: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=85' },
  { category: 'jobs', subcategory: 'freelance-remote', title: 'Remote content writing projects', description: 'Flexible writing assignments for clear communicators. Send a short writing sample to apply.', price: null, condition: 'NOT_APPLICABLE', attributes: { employment_type: 'Remote' }, image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=85' },

  { category: 'services', subcategory: 'cleaning', title: 'Reliable home cleaning service', description: 'Careful home cleaning for apartments and houses. One-time and recurring appointments available.', price: 8500, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85' },
  { category: 'services', subcategory: 'electrical', title: 'Residential electrical repairs', description: 'Electrical repair and installation service for homes. Contact us to arrange a visit.', price: 5000, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1621905251918-48416bd8575a?auto=format&fit=crop&w=900&q=85' },
  { category: 'services', subcategory: 'plumbing', title: 'Plumbing repairs and maintenance', description: 'Help with taps, pipes, leaks and bathroom fittings. Clear estimates before work begins.', price: 4500, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=900&q=85' },
  { category: 'services', subcategory: 'photography', title: 'Portrait and family photography', description: 'Relaxed photo sessions for families and individuals, with edited digital images included.', price: 18000, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85' },
  { category: 'services', subcategory: 'repairs', title: 'Laptop repair and tune-up', description: 'Laptop diagnosis, cleanup and common hardware repairs. Ask about your device model.', price: 3500, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1588702547919-26089e690ecc?auto=format&fit=crop&w=900&q=85' },
  { category: 'services', subcategory: 'transport', title: 'Small-item delivery service', description: 'Dependable local delivery for parcels and small household items. Same-day slots vary.', price: 2500, condition: 'NOT_APPLICABLE', attributes: {}, image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=900&q=85' },

  { category: 'pets-animals', subcategory: 'dogs', title: 'Friendly family dog · responsible home', description: 'Gentle, social dog seeking a caring home. Please contact us to discuss responsible adoption.', price: null, condition: 'NOT_APPLICABLE', attributes: { animal: 'Dog' }, image: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85' },
  { category: 'pets-animals', subcategory: 'cats', title: 'Playful kittens for adoption', description: 'Healthy, playful kittens looking for loving homes. Please ask about their care and adoption.', price: null, condition: 'NOT_APPLICABLE', attributes: { animal: 'Cat' }, image: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=900&q=85' },
  { category: 'pets-animals', subcategory: 'birds', title: 'Handmade bird cage and accessories', description: 'Clean, sturdy cage with feeding cups. Suitable for small domestic birds.', price: 8500, condition: 'GOOD', attributes: { item_type: 'Bird supplies' }, image: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=900&q=85' },
  { category: 'pets-animals', subcategory: 'fish', title: 'Aquarium starter kit', description: 'Glass aquarium with filter and basic accessories, ready to set up at home.', price: 12000, condition: 'GOOD', attributes: { item_type: 'Aquarium' }, image: 'https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=900&q=85' },
  { category: 'pets-animals', subcategory: 'pet-accessories', title: 'Pet carrier and travel bowl set', description: 'Practical pet carrier and foldable bowl set, cleaned and ready for use.', price: 6500, condition: 'LIKE_NEW', attributes: { item_type: 'Pet accessories' }, image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=85' },
  { category: 'pets-animals', subcategory: 'farm-animals', title: 'Healthy backyard hens', description: 'Healthy backyard hens raised with care. Contact for availability and collection details.', price: 2500, condition: 'NOT_APPLICABLE', attributes: { animal: 'Hens' }, image: 'https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=900&q=85' },

  { category: 'agriculture', subcategory: 'seeds-plants', title: 'Fruit tree seedlings from nursery', description: 'Healthy fruit tree seedlings grown at our nursery. Several varieties available.', price: 1200, condition: 'NEW', attributes: { plant_type: 'Fruit trees' }, image: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=900&q=85' },
  { category: 'agriculture', subcategory: 'farming-equipment', title: 'Manual garden tiller', description: 'Useful soil preparation tool for home gardens and small plots, in good working order.', price: 18500, condition: 'GOOD', attributes: { equipment_type: 'Tiller' }, image: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=900&q=85' },
  { category: 'agriculture', subcategory: 'agricultural-products', title: 'Fresh seasonal produce basket', description: 'Freshly harvested seasonal vegetables from a local grower. Collection and delivery options.', price: 2800, condition: 'NEW', attributes: { produce: 'Seasonal vegetables' }, image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=85' },
  { category: 'agriculture', subcategory: 'livestock', title: 'Healthy young goats', description: 'Well-cared-for young goats from a local farm. Contact for details and viewing.', price: 32000, condition: 'NOT_APPLICABLE', attributes: { animal: 'Goat' }, image: 'https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&w=900&q=85' },
  { category: 'agriculture', subcategory: 'agricultural-land', title: 'Small agricultural plot · 1 acre', description: 'Productive land suitable for cultivation, with access to a local road.', price: 8500000, condition: 'NOT_APPLICABLE', attributes: { land_size: 1, land_size_unit: 'Acre', land_type: 'Agricultural', road_access: 'Yes' }, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85' },
  { category: 'agriculture', subcategory: 'seeds-plants', title: 'Home garden herb plant collection', description: 'Easy-to-grow herb plants for a balcony or home garden. Multiple varieties available.', price: 900, condition: 'NEW', attributes: { plant_type: 'Herbs' }, image: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=900&q=85' },

  { category: 'business-industry', subcategory: 'business-machinery', title: 'Commercial espresso machine', description: 'Well-maintained coffee machine for a cafe or restaurant, ready for inspection.', price: 285000, condition: 'GOOD', attributes: { equipment_type: 'Coffee machine' }, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85' },
  { category: 'business-industry', subcategory: 'office-equipment', title: 'Office desk and ergonomic chair', description: 'Comfortable workstation set in good condition, suitable for a home office or small business.', price: 42000, condition: 'GOOD', attributes: { item_type: 'Office furniture' }, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=85' },
  { category: 'business-industry', subcategory: 'industrial-equipment', title: 'Workshop air compressor', description: 'Reliable compressor for workshop use, with hose and fittings included.', price: 98000, condition: 'GOOD', attributes: { equipment_type: 'Air compressor' }, image: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=900&q=85' },
  { category: 'business-industry', subcategory: 'wholesale-products', title: 'Reusable shopping bags · wholesale', description: 'Durable reusable bags available in bulk for shops and events. Ask about quantity pricing.', price: 180, condition: 'NEW', attributes: { product_type: 'Shopping bags' }, image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=85' },
  { category: 'business-industry', subcategory: 'business-opportunities', title: 'Small cafe business opportunity', description: 'Opportunity to take over a compact cafe setup. Details shared with interested buyers.', price: 1850000, condition: 'GOOD', attributes: { opportunity_type: 'Cafe' }, image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=85' },
  { category: 'business-industry', subcategory: 'business-commercial-property', title: 'Small office space for lease', description: 'Bright office unit with convenient access and flexible layout for a growing business.', price: 75000, condition: 'NOT_APPLICABLE', attributes: { property_type: 'Office' }, image: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=900&q=85' },

  { category: 'education', subcategory: 'education-tuition', title: 'English tuition for O/L students', description: 'Friendly English tuition for O/L students, with individual guidance and focused exam preparation.', price: 2500, condition: 'NOT_APPLICABLE', attributes: { subject: 'English', grade: 'O/L' }, image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85' },
  { category: 'education', subcategory: 'books', title: 'School revision books · set', description: 'Gently used school revision books in good condition. Message for the available subjects.', price: 3200, condition: 'GOOD', attributes: { item_type: 'Books' }, image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=85' },
  { category: 'education', subcategory: 'courses-training', title: 'Beginner computer skills course', description: 'Practical beginner course covering documents, spreadsheets and safe internet use.', price: 8500, condition: 'NOT_APPLICABLE', attributes: { course_level: 'Beginner' }, image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85' },
  { category: 'education', subcategory: 'educational-equipment', title: 'Scientific calculator · excellent condition', description: 'Reliable scientific calculator suitable for school and tuition classes.', price: 4500, condition: 'LIKE_NEW', attributes: { item_type: 'Calculator' }, image: 'https://images.unsplash.com/photo-1612277795421-9bc7706a4a34?auto=format&fit=crop&w=900&q=85' },
  { category: 'education', subcategory: 'education-tuition', title: 'Mathematics tuition for Grade 10', description: 'Patient mathematics tuition with practice questions and regular progress feedback.', price: 3000, condition: 'NOT_APPLICABLE', attributes: { subject: 'Mathematics', grade: 10 }, image: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85' },
  { category: 'education', subcategory: 'books', title: 'English novels and reading books', description: 'A small bundle of popular English reading books, carefully kept and ready for collection.', price: 2400, condition: 'GOOD', attributes: { item_type: 'Books', language: 'English' }, image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=85' },

  { category: 'hobbies-sports', subcategory: 'musical-instruments', title: 'Acoustic guitar with carry case', description: 'Great starter guitar with a padded carry case and spare strings included.', price: 32000, condition: 'GOOD', attributes: { instrument: 'Acoustic guitar' }, image: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=900&q=85' },
  { category: 'hobbies-sports', subcategory: 'sports-equipment', title: 'Badminton racket pair and shuttlecocks', description: 'Lightweight racket set for casual games and practice. Everything is ready to play.', price: 7800, condition: 'LIKE_NEW', attributes: { sport: 'Badminton' }, image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=900&q=85' },
  { category: 'hobbies-sports', subcategory: 'toys-games', title: 'Family board game collection', description: 'A selection of family board games with complete pieces, ready for game night.', price: 6500, condition: 'GOOD', attributes: { item_type: 'Board games' }, image: 'https://images.unsplash.com/photo-1606503153255-59d8b8b8219a?auto=format&fit=crop&w=900&q=85' },
  { category: 'hobbies-sports', subcategory: 'sports-equipment', title: 'Adjustable dumbbell set', description: 'Compact adjustable weights for home workouts. Well looked after and easy to store.', price: 18500, condition: 'GOOD', attributes: { equipment_type: 'Weights' }, image: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=85' },
  { category: 'hobbies-sports', subcategory: 'collectibles', title: 'Vintage local postage stamp set', description: 'Carefully stored stamp collection for hobbyists. Ask for close-up photos and details.', price: 12000, condition: 'GOOD', attributes: { collectible_type: 'Stamps' }, image: 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=900&q=85' },
  { category: 'hobbies-sports', subcategory: 'musical-instruments', title: 'Digital keyboard for beginners', description: 'Entry-level keyboard with built-in tones and power adapter included.', price: 28500, condition: 'GOOD', attributes: { instrument: 'Keyboard' }, image: 'https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=900&q=85' },

  { category: 'wedding-events', subcategory: 'wedding-dresses', title: 'Elegant bridal dress for hire', description: 'Beautifully maintained bridal dress available for hire. Arrange a fitting by appointment.', price: 45000, condition: 'LIKE_NEW', attributes: { item_type: 'Bridal dress', service: 'Rental' }, image: 'https://images.unsplash.com/photo-1594552072238-b8a33785b261?auto=format&fit=crop&w=900&q=85' },
  { category: 'wedding-events', subcategory: 'event-photography', title: 'Wedding photography packages', description: 'Photography packages with planning support and edited digital images.', price: 85000, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Photography' }, image: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=85' },
  { category: 'wedding-events', subcategory: 'event-decorations', title: 'Wedding table decor package', description: 'Tasteful table decorations and centrepieces for weddings and special celebrations.', price: 32000, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Decorations' }, image: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=85' },
  { category: 'wedding-events', subcategory: 'catering', title: 'Homecoming buffet catering', description: 'Freshly prepared buffet options for family gatherings and homecoming celebrations.', price: 1800, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Catering' }, image: 'https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=900&q=85' },
  { category: 'wedding-events', subcategory: 'event-venues', title: 'Garden venue for small events', description: 'Green outdoor venue with a covered area, suitable for intimate events and celebrations.', price: 95000, condition: 'NOT_APPLICABLE', attributes: { venue_type: 'Garden' }, image: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=85' },
  { category: 'wedding-events', subcategory: 'event-services', title: 'Event planning and coordination', description: 'Friendly event coordination service to help organise schedules, vendors and decorations.', price: 55000, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Event planning' }, image: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=900&q=85' },

  { category: 'travel-accommodation', subcategory: 'villas', title: 'Beach villa stay near Unawatuna', description: 'Relaxing holiday villa close to the beach, suitable for families and small groups.', price: 18000, condition: 'NOT_APPLICABLE', attributes: { accommodation_type: 'Villa' }, image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=85' },
  { category: 'travel-accommodation', subcategory: 'hotels-guesthouses', title: 'Guesthouse room with breakfast', description: 'Comfortable guesthouse room with breakfast option and easy access to local attractions.', price: 9500, condition: 'NOT_APPLICABLE', attributes: { accommodation_type: 'Guesthouse' }, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=85' },
  { category: 'travel-accommodation', subcategory: 'tours', title: 'Local hill-country day tour', description: 'Guided day trip to scenic viewpoints and local attractions. Custom stops can be discussed.', price: 12500, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Guided tour' }, image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85' },
  { category: 'travel-accommodation', subcategory: 'travel-services', title: 'Airport pickup and drop-off', description: 'Pre-booked airport transfer service with comfortable vehicles and flexible pickup times.', price: 8500, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Airport transfer' }, image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=85' },
  { category: 'travel-accommodation', subcategory: 'villas', title: 'Quiet holiday home with garden', description: 'Peaceful holiday home with a private garden and space to relax after exploring the area.', price: 14500, condition: 'NOT_APPLICABLE', attributes: { accommodation_type: 'Holiday home' }, image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=85' },
  { category: 'travel-accommodation', subcategory: 'tours', title: 'Wildlife and nature excursion', description: 'Small-group nature outing with local guidance. Contact for route and availability.', price: 16000, condition: 'NOT_APPLICABLE', attributes: { service_type: 'Nature tour' }, image: 'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=900&q=85' },

  { category: 'other', subcategory: 'free-items', title: 'Books available free for collection', description: 'A selection of gently used books available free. Message to arrange a convenient pickup.', price: 0, condition: 'GOOD', attributes: {}, image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=900&q=85' },
  { category: 'other', subcategory: 'miscellaneous', title: 'Useful household storage boxes', description: 'Clean, sturdy storage boxes in assorted sizes. Sold together as a practical bundle.', price: 3500, condition: 'GOOD', attributes: { item_type: 'Household' }, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85' },
  { category: 'other', subcategory: 'miscellaneous', title: 'Desk lamp in excellent condition', description: 'Adjustable desk lamp with a bright, even light, ideal for a reading or study corner.', price: 4200, condition: 'LIKE_NEW', attributes: { item_type: 'Home accessory' }, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85' },
  { category: 'other', subcategory: 'free-items', title: 'Potted plants free to a new home', description: 'A few healthy potted plants available free for collection by someone who can care for them.', price: 0, condition: 'GOOD', attributes: { item_type: 'Plants' }, image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=900&q=85' },
  { category: 'other', subcategory: 'miscellaneous', title: 'Reusable picnic set for family outings', description: 'Lightweight picnic set with reusable plates and cups, ready for a day out.', price: 5800, condition: 'LIKE_NEW', attributes: { item_type: 'Outdoor' }, image: 'https://images.unsplash.com/photo-1478131143081-80f7f84ca84d?auto=format&fit=crop&w=900&q=85' },
];

const locations = [
  { province: 'Western', district: 'Colombo', city: 'Colombo' },
  { province: 'Western', district: 'Gampaha', city: 'Negombo' },
  { province: 'Central', district: 'Kandy', city: 'Kandy' },
  { province: 'Southern', district: 'Galle', city: 'Galle' },
  { province: 'Western', district: 'Kalutara', city: 'Panadura' },
  { province: 'North Western', district: 'Kurunegala', city: 'Kurunegala' },
  { province: 'North Central', district: 'Anuradhapura', city: 'Anuradhapura' },
  { province: 'Eastern', district: 'Batticaloa', city: 'Batticaloa' },
  { province: 'Uva', district: 'Badulla', city: 'Badulla' },
  { province: 'Sabaragamuwa', district: 'Ratnapura', city: 'Ratnapura' },
];

function shuffle<T>(items: T[]) {
  for (let index = items.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL in .env before seeding sample ads.');
  const url = new URL(connectionString);
  const connection = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\/+/, '')),
  });

  try {
    const [sellerRows] = await connection.execute(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      ['sample-listings@upmart.invalid'],
    );
    const seller = Array.isArray(sellerRows) ? sellerRows[0] as { id: string | number } | undefined : undefined;
    if (!seller) throw new Error('Sample seller is missing. Run npm run db:setup first.');

    const [categoryRows] = await connection.execute(
      `SELECT c.slug AS categorySlug, CAST(c.id AS CHAR) AS categoryId,
          sc.slug AS subcategorySlug, CAST(sc.id AS CHAR) AS subcategoryId
       FROM categories c JOIN subcategories sc ON sc.category_id = c.id
       WHERE c.is_active = TRUE AND sc.is_active = TRUE`,
    );
    const subcategoryIds = new Map<string, { categorySlug: string; categoryId: string; subcategorySlug: string; subcategoryId: string }>();
    for (const row of categoryRows as { categorySlug: string; categoryId: string; subcategorySlug: string; subcategoryId: string }[]) {
      subcategoryIds.set(`${row.categorySlug}:${row.subcategorySlug}`, row);
    }
    const categorySlugs = [...new Set(templates.map((template) => template.category))];
    const orderedCategories: string[] = [];
    while (orderedCategories.length < 100) orderedCategories.push(...categorySlugs);
    const shuffledCategories = shuffle(orderedCategories.slice(0, 100));
    const counts = new Map<string, number>();
    const startingTime = Date.now();
    let insertedCount = 0;
    let existingCount = 0;

    await connection.beginTransaction();
    try {
      for (let index = 0; index < 100; index++) {
        const category = shuffledCategories[index];
        const categoryTemplates = templates.filter((template) => template.category === category);
        const categoryIndex = counts.get(category) ?? 0;
        counts.set(category, categoryIndex + 1);
        const template = categoryTemplates[categoryIndex % categoryTemplates.length];
        const subcategory = subcategoryIds.get(`${template.category}:${template.subcategory}`);
        if (!subcategory) {
          throw new Error(`Active subcategory not found: ${template.category}/${template.subcategory}.`);
        }

        const location = locations[Math.floor(Math.random() * locations.length)];
        const slug = `sample-shuffle-${String(index + 1).padStart(3, '0')}`;
        const title = `${template.title} · ${location.city}`;
        const description = `${template.description} Available in ${location.city}, ${location.district}. Contact us to arrange a viewing or ask any questions.`;
        const createdAt = new Date(startingTime - Math.floor(Math.random() * 27 * 24 * 60 * 60 * 1000));
        const [insertResult] = await connection.execute(
          `INSERT IGNORE INTO listings
            (user_id, category_id, subcategory_id, title, slug, description, price, item_condition,
             province, district, city, dynamic_attributes, status, show_phone, contact_preference,
             created_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', FALSE, 'PHONE', ?,
             DATE_ADD(?, INTERVAL 1 MONTH))`,
          [
            seller.id, subcategory.categoryId, subcategory.subcategoryId, title, slug,
            description, template.price, template.condition, location.province, location.district,
            location.city, JSON.stringify(template.attributes), createdAt, createdAt,
          ],
        );
        if ((insertResult as { affectedRows: number }).affectedRows === 0) {
          existingCount++;
          continue;
        }

        const [listingRows] = await connection.execute(
          'SELECT id FROM listings WHERE slug = ? LIMIT 1',
          [slug],
        );
        const listing = Array.isArray(listingRows) ? listingRows[0] as { id: string | number } | undefined : undefined;
        if (!listing) throw new Error(`Inserted sample listing could not be reloaded: ${slug}.`);
        await connection.execute(
          `INSERT INTO listing_images (listing_id, image_url, alt_text, display_order, is_cover)
           VALUES (?, ?, ?, 0, TRUE)`,
          [listing.id, template.image, title],
        );
        insertedCount++;
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }

    console.log(`Added ${insertedCount} shuffled sample ads across ${categorySlugs.length} categories; ${existingCount} already existed.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('Could not seed sample ads.', error);
  process.exitCode = 1;
});
