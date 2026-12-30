UPDATE subcategories sc
JOIN categories c ON c.id = sc.category_id
SET sc.attribute_schema = JSON_ARRAY(
  JSON_OBJECT('key', 'make', 'label', 'Make', 'type', 'text', 'required', FALSE),
  JSON_OBJECT('key', 'model', 'label', 'Model', 'type', 'text', 'required', FALSE)
)
WHERE c.slug = 'vehicles'
  AND sc.slug IN ('heavy-machinery', 'boats', 'vehicle-parts-accessories')
  AND (sc.attribute_schema IS NULL OR JSON_LENGTH(sc.attribute_schema) = 0);
