UPDATE subcategories sc
JOIN categories c ON c.id = sc.category_id
SET sc.attribute_schema = JSON_ARRAY(
  JSON_OBJECT('key','land_size','label','Land size','type','number','required',TRUE,'min',0.01),
  JSON_OBJECT('key','land_size_unit','label','Land size unit','type','select','options',JSON_ARRAY('Perch','Sqft'),'required',TRUE),
  JSON_OBJECT('key','land_type','label','Land type','type','select','options',JSON_ARRAY('Residential','Commercial','Agricultural','Other'),'required',FALSE),
  JSON_OBJECT('key','road_access','label','Road access','type','select','options',JSON_ARRAY('Yes','No'),'required',FALSE)
)
WHERE c.slug = 'property' AND sc.slug = 'land';
