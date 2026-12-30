import type { Metadata } from 'next';

export function getSiteUrl() {
  return (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function absoluteUrl(path = '/') {
  const base = getSiteUrl();
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function canonicalMetadata(path: string, metadata: Metadata = {}) {
  const title = typeof metadata.title === 'string' && metadata.title.endsWith(' | UpMart.lk')
    ? { absolute: metadata.title }
    : metadata.title;
  return {
    ...metadata,
    title,
    alternates: {
      canonical: absoluteUrl(path),
      ...metadata.alternates,
    },
  } satisfies Metadata;
}

export function truncateMeta(value: string | null | undefined, limit: number) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length <= limit ? text : `${text.slice(0, limit - 1).trim()}…`;
}

export function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function listingSeoTitle(title: string, city?: string, district?: string) {
  const location = city?.trim() || district?.trim();
  return truncateMeta(location ? `${title} in ${location} | UpMart.lk` : `${title} | UpMart.lk`, 60);
}

export function listingSeoDescription(description: string, title: string, city?: string, district?: string) {
  const location = [city, district].filter(Boolean).join(', ');
  const fallback = location
    ? `Find ${title} for sale in ${location}, Sri Lanka. View photos, price, specifications and seller details on UpMart.lk.`
    : `Find ${title} for sale in Sri Lanka. View photos, price, specifications and seller details on UpMart.lk.`;
  return truncateMeta(description?.trim() ? description : fallback, 160);
}
