import type { RowDataPacket } from 'mysql2/promise';
import { getVehicleMakes, getVehicleModels } from '@/lib/vehicle-catalog';
import { queryRows } from '@/lib/mysql';

const vehicleAliases: Record<string, { subcategorySlug: string; condition?: string; vehicleType?: string }> = {
  cars: { subcategorySlug: 'cars' },
  suvs: { subcategorySlug: 'cars', vehicleType: 'SUV' },
  vans: { subcategorySlug: 'vans-buses' },
  motorcycles: { subcategorySlug: 'motorcycles' },
  bikes: { subcategorySlug: 'motorcycles' },
  'three-wheelers': { subcategorySlug: 'three-wheelers' },
  trucks: { subcategorySlug: 'trucks' },
  'used-cars': { subcategorySlug: 'cars', condition: 'USED' },
  'new-cars': { subcategorySlug: 'cars', condition: 'NEW' },
  'electric-vehicles': { subcategorySlug: 'cars' },
};

export type CategoryLanding = {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  categoryDescription: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  subcategorySlug: string | null;
  pathSlug: string;
  condition: string | null;
  vehicleType?: string;
  electricOnly?: boolean;
};

export type VehicleFacet = { kind: 'make' | 'model'; make: string; model?: string; label: string };

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function resolveCategoryLanding(pathSlug: string): Promise<CategoryLanding | null> {
  const categories = await queryRows<RowDataPacket & { id: string; name: string; slug: string; description: string | null }>(
    'SELECT CAST(id AS CHAR) AS id,name,slug,description FROM categories WHERE slug=? AND is_active=TRUE LIMIT 1',
    [pathSlug],
  );
  const category = categories[0];
  if (category) {
    return {
      categoryId: String(category.id), categoryName: category.name, categorySlug: category.slug,
      categoryDescription: category.description, subcategoryId: null, subcategoryName: null,
      subcategorySlug: null, pathSlug, condition: null,
    };
  }

  const alias = vehicleAliases[pathSlug];
  if (alias) {
    const subcategories = await queryRows<RowDataPacket & {
      categoryId: string; categoryName: string; categorySlug: string; categoryDescription: string | null;
      subcategoryId: string; subcategoryName: string; subcategorySlug: string;
    }>(
      `SELECT CAST(c.id AS CHAR) AS categoryId,c.name AS categoryName,c.slug AS categorySlug,c.description AS categoryDescription,
        CAST(sc.id AS CHAR) AS subcategoryId,sc.name AS subcategoryName,sc.slug AS subcategorySlug
       FROM categories c JOIN subcategories sc ON sc.category_id=c.id
       WHERE c.slug='vehicles' AND c.is_active=TRUE AND sc.slug=? AND sc.is_active=TRUE LIMIT 1`,
      [alias.subcategorySlug],
    );
    const row = subcategories[0];
    if (!row) return null;
    return {
      categoryId: String(row.categoryId), categoryName: row.categoryName, categorySlug: row.categorySlug,
      categoryDescription: row.categoryDescription, subcategoryId: String(row.subcategoryId),
      subcategoryName: row.subcategoryName, subcategorySlug: row.subcategorySlug,
      pathSlug, condition: alias.condition ?? null,
      vehicleType: alias.vehicleType,
      electricOnly: pathSlug === 'electric-vehicles',
    };
  }
  return null;
}

export async function resolveSubcategory(parent: CategoryLanding, facetSlug: string) {
  if (parent.subcategoryId) return null;
  const rows = await queryRows<RowDataPacket & { id: string; name: string; slug: string }>(
    `SELECT CAST(id AS CHAR) AS id,name,slug FROM subcategories
     WHERE category_id=? AND slug=? AND is_active=TRUE LIMIT 1`,
    [parent.categoryId, facetSlug],
  );
  const row = rows[0];
  if (!row) return null;
  return { ...parent, subcategoryId: String(row.id), subcategoryName: row.name, subcategorySlug: row.slug, pathSlug: facetSlug };
}

export async function resolveVehicleFacet(facetSlug: string, subcategorySlug?: string | null): Promise<VehicleFacet | null> {
  const catalogs = subcategorySlug ? [subcategorySlug] : ['cars', 'vans-buses', 'motorcycles', 'three-wheelers', 'trucks', 'heavy-machinery', 'boats'];
  for (const catalog of catalogs) {
    for (const make of getVehicleMakes(catalog)) {
      if (slugify(make) === facetSlug) return { kind: 'make', make, label: make };
      for (const model of getVehicleModels(catalog, make)) {
        if (slugify(`${make}-${model}`) === facetSlug) return { kind: 'model', make, model, label: `${make} ${model}` };
      }
    }
  }
  const rows = await queryRows<RowDataPacket & { make: string; model: string | null }>(
    `SELECT DISTINCT
       JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) AS make,
       JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.model')) AS model
     FROM listings l JOIN categories c ON c.id=l.category_id
     LEFT JOIN subcategories sc ON sc.id=l.subcategory_id AND sc.category_id=l.category_id
     WHERE c.slug='vehicles' AND l.status='ACTIVE'
       AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
       AND JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) IS NOT NULL
       ${subcategorySlug ? 'AND sc.slug=?' : ''}
     LIMIT 5000`,
    subcategorySlug ? [subcategorySlug] : [],
  );
  const make = rows.find((row) => slugify(row.make) === facetSlug);
  if (make) return { kind: 'make', make: make.make, label: make.make };
  const model = rows.find((row) => row.model && slugify(`${row.make}-${row.model}`) === facetSlug);
  if (model?.model) return { kind: 'model', make: model.make, model: model.model, label: `${model.make} ${model.model}` };
  return null;
}

export function buildListingFilters(landing: CategoryLanding, options: {
  district?: string;
  subcategory?: CategoryLanding | null;
  vehicleFacet?: VehicleFacet | null;
} = {}) {
  const clauses = ['l.category_id=?', "l.status='ACTIVE'", '(l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)'];
  const values: (string | number)[] = [landing.categoryId];
  const subcategoryId = options.subcategory?.subcategoryId ?? landing.subcategoryId;
  const condition = landing.condition;
  if (subcategoryId) {
    clauses.push('l.subcategory_id=?');
    values.push(subcategoryId);
  }
  if (condition) {
    if (landing.pathSlug === 'new-cars') {
      clauses.push("l.item_condition IN ('NEW','BRAND_NEW')");
    } else {
      clauses.push('l.item_condition=?');
      values.push(condition);
    }
  }
  if (landing.vehicleType) {
    clauses.push("LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.vehicle_type')))=LOWER(?)");
    values.push(landing.vehicleType);
  }
  if (options.district) {
    clauses.push('l.district=?');
    values.push(options.district);
  }
  if (options.vehicleFacet) {
    clauses.push("LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')))=LOWER(?)");
    values.push(options.vehicleFacet.make);
    if (options.vehicleFacet.model) {
      clauses.push("LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.model')))=LOWER(?)");
      values.push(options.vehicleFacet.model);
    }
  }
  if (landing.electricOnly) {
    clauses.push("LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.fuel')))='electric'");
  }
  return { sql: clauses.join(' AND '), values };
}
