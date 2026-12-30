import { translate, type Locale, type TranslationKey } from '@/lib/i18n';

type ListingConditionOption = { value: string; label: TranslationKey };

const standardConditionOptions: ListingConditionOption[] = [
  { value: 'NEW', label: 'search.new' },
  { value: 'LIKE_NEW', label: 'search.likeNew' },
  { value: 'GOOD', label: 'search.good' },
  { value: 'FAIR', label: 'search.fair' },
  { value: 'FOR_PARTS', label: 'search.parts' },
  { value: 'NOT_APPLICABLE', label: 'search.notApplicable' },
];

export function getListingConditionOptions(categorySlug?: string): ListingConditionOption[] {
  const vehicleConditionOptions: ListingConditionOption[] = [
    { value: 'USED', label: 'listing.used' },
    { value: 'BRAND_NEW', label: 'listing.brandNew' },
    ...standardConditionOptions.slice(2),
  ];
  if (categorySlug === 'vehicles') return vehicleConditionOptions;
  if (!categorySlug) return [...standardConditionOptions, ...vehicleConditionOptions.slice(0, 2)];
  return standardConditionOptions;
}

export function formatListingCondition(condition: string, categorySlug: string, locale: Locale = 'en') {
  if (condition === 'BRAND_NEW' || (categorySlug === 'vehicles' && condition === 'NEW')) {
    return translate(locale, 'listing.brandNew');
  }
  if (condition === 'USED') return translate(locale, 'listing.used');
  const option = standardConditionOptions.find((candidate) => candidate.value === condition);
  return option ? translate(locale, option.label) : condition.replaceAll('_', ' ');
}

export function getListingAttributes(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function formatLandSize(attributes: Record<string, unknown>, locale: Locale = 'en') {
  const value = attributes.land_size;
  if (value == null || value === '') return null;
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return String(value);

  const unit = attributes.land_size_unit;
  if (unit === 'Perch') {
    return `${size.toLocaleString(`${locale}-LK`)} ${translate(locale, size === 1 ? 'listing.perch' : 'listing.perches')}`;
  }
  if (unit === 'Sqft') return `${size.toLocaleString(`${locale}-LK`)} ${translate(locale, 'listing.sqft')}`;
  return String(value);
}

export function formatListingPrice(
  price: number | null | undefined,
  isLandListing: boolean,
  attributes: Record<string, unknown>,
  locale: Locale = 'en',
) {
  if (price == null) return translate(locale, 'listing.priceNegotiable');
  const formatted = `Rs. ${Math.round(price).toLocaleString(`${locale}-LK`)}`;
  const unit = attributes.land_size_unit;
  if (!isLandListing || (unit !== 'Perch' && unit !== 'Sqft')) return formatted;
  return translate(locale, unit === 'Perch' ? 'listing.pricePerPerch' : 'listing.pricePerSqft')
    .replace('{price}', formatted);
}

