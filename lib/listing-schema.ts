import { z } from 'zod';

export const listingInputSchema = z.object({
  title: z.string().trim().min(5).max(160),
  description: z.string().trim().min(20).max(10000),
  categoryId: z.string().regex(/^\d+$/).max(20),
  subcategoryId: z.string().regex(/^\d+$/).max(20),
  price: z.number().nonnegative().max(9999999999.99).nullable().optional(),
  condition: z.enum(['NEW', 'LIKE_NEW', 'USED', 'BRAND_NEW', 'GOOD', 'FAIR', 'FOR_PARTS', 'NOT_APPLICABLE']).default('GOOD'),
  province: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(100),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  dynamicAttributes: z.record(z.unknown()).default({}),
  contactPhone: z.string().trim().min(7).max(30),
  allowWhatsApp: z.boolean().default(true),
});

export function validateListingCondition(categorySlug: string, condition: string) {
  if (categorySlug !== 'vehicles' && (condition === 'USED' || condition === 'BRAND_NEW')) {
    return 'Used and Brand New conditions are only available for vehicles.';
  }
  return null;
}

type AttributeField = {
  key: string;
  label?: string;
  required?: boolean;
  type?: string;
  options?: unknown;
  min?: number;
};

export function validateListingAttributes(
  schema: unknown,
  attributes: Record<string, unknown>,
  isLandListing: boolean,
) {
  const fields = Array.isArray(schema)
    ? schema.filter((field): field is AttributeField => Boolean(field && typeof field === 'object' && 'key' in field && typeof field.key === 'string'))
    : [];
  const knownKeys = new Set(fields.map((field) => field.key));

  if (isLandListing) {
    knownKeys.add('land_size_unit');
    const landSize = attributes.land_size;
    if ((typeof landSize !== 'string' && typeof landSize !== 'number') || String(landSize).trim() === '') {
      return 'Land size is required.';
    }
    const numericLandSize = Number(landSize);
    if (!Number.isFinite(numericLandSize) || numericLandSize < 0.01) {
      return 'Land size must be at least 0.01.';
    }
    if (attributes.land_size_unit !== 'Perch' && attributes.land_size_unit !== 'Sqft') {
      return 'Choose whether the land price is per perch or per sqft.';
    }
  }

  for (const field of fields) {
    const value = attributes[field.key];
    const empty = value == null || String(value).trim() === '';
    if (field.required && empty) return `${field.label ?? field.key} is required for this category.`;
    if (empty) continue;
    if (typeof value === 'object') return `${field.label ?? field.key} must be a simple value.`;
    if (field.type === 'number') {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) return `${field.label ?? field.key} must be a valid number.`;
      if (typeof field.min === 'number' && numericValue < field.min) return `${field.label ?? field.key} must be at least ${field.min}.`;
    }
    if (field.type === 'select' && Array.isArray(field.options) && !field.options.includes(String(value))) {
      return `Choose a valid value for ${field.label ?? field.key}.`;
    }
  }

  for (const key of Object.keys(attributes)) {
    if (!knownKeys.has(key)) return `Unexpected specification: ${key}. Reload the form and try again.`;
  }

  return null;
}
