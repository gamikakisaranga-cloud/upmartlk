import { translate, type Locale } from '@/lib/i18n';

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

