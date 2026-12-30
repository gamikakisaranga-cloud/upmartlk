UPDATE subcategories sc
JOIN categories c ON c.id = sc.category_id
SET sc.attribute_schema = JSON_ARRAY_APPEND(
  COALESCE(sc.attribute_schema, JSON_ARRAY()),
  '$',
  JSON_OBJECT(
    'key', 'vehicle_type',
    'label', 'Vehicle type',
    'type', 'select',
    'options', JSON_ARRAY('SUV', 'Crossover', 'Sedan', 'Hatchback', 'Wagon', 'Coupe', 'Pickup', 'Other'),
    'required', FALSE
  )
)
WHERE c.slug = 'vehicles'
  AND sc.slug = 'cars'
  AND JSON_CONTAINS(COALESCE(sc.attribute_schema, JSON_ARRAY()), JSON_OBJECT('key', 'vehicle_type'), '$') = 0;

UPDATE subcategories sc
JOIN categories c ON c.id = sc.category_id
SET sc.attribute_schema = JSON_ARRAY_APPEND(
  COALESCE(sc.attribute_schema, JSON_ARRAY()),
  '$',
  JSON_OBJECT('key', 'engine_cc', 'label', 'Engine capacity (cc)', 'type', 'number', 'required', FALSE)
)
WHERE c.slug = 'vehicles'
  AND sc.slug = 'cars'
  AND JSON_CONTAINS(COALESCE(sc.attribute_schema, JSON_ARRAY()), JSON_OBJECT('key', 'engine_cc'), '$') = 0;
