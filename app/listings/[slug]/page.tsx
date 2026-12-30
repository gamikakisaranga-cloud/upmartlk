import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';
import { DEMO_LISTINGS } from '@/lib/demo-listings';
import { ListingDetailClient, type ListingDetailData } from '@/components/listing-detail-client';
import { getActiveUser } from '@/lib/auth';
import { getListingAttributes } from '@/lib/listing-display';
import { absoluteUrl, canonicalMetadata, listingSeoDescription, listingSeoTitle } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type Props = { params: { slug: string }; searchParams?: { returnTo?: string | string[] } };
type ListingImageRow = RowDataPacket & { url: string; altText: string | null };
type ListingSeoData = {
  title: string;
  description: string;
  city: string;
  district: string;
  categorySlug: string;
  condition?: string;
  attributes?: unknown;
  price?: number | null;
};
type ListingRow = RowDataPacket & ListingSeoData & {
  id: string;
  ownerId: string;
  slug: string;
  price: number | null;
  status: 'ACTIVE' | 'PENDING' | 'SOLD';
  condition: string;
  province: string;
  createdAt: Date | string;
  viewsCount: number;
  contactPreference: string;
  imageUrl: string | null;
  imageAlt: string | null;
  categoryName: string;
  subcategoryName: string | null;
  subcategorySlug: string | null;
  sellerName: string;
  sellerVerified: number;
  sellerMember: number;
  contactPhone: string | null;
  shopSlug: string | null;
  shopName: string | null;
  shopLogoUrl: string | null;
};

function truncateJson(value: string) {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length <= 5000 ? text : `${text.slice(0, 4997)}...`;
}

function getListingSeoCopy(listing: ListingSeoData | null, title: string) {
  if (!listing || listing.categorySlug !== 'vehicles') {
    return {
      title: listingSeoTitle(title, listing?.city, listing?.district),
      description: listingSeoDescription(listing?.description ?? '', title, listing?.city, listing?.district),
    };
  }
  let attributes = listing.attributes;
  if (typeof attributes === 'string') attributes = JSON.parse(attributes) as unknown;
  const values = attributes && typeof attributes === 'object' && !Array.isArray(attributes)
    ? attributes as Record<string, unknown>
    : {};
  const value = (key: string) => {
    const item = values[key];
    return typeof item === 'string' || typeof item === 'number' ? String(item).trim() : '';
  };
  const make = value('make');
  const model = value('model');
  const year = value('year');
  const identity = [make, model, year].filter(Boolean).join(' ');
  const missingIdentity = [make, model, year].filter((part) => part && !title.toLowerCase().includes(part.toLowerCase()));
  const enrichedTitle = missingIdentity.length ? `${missingIdentity.join(' ')} — ${title}` : title;
  const specificationParts = [
    year ? `Year ${year}` : '',
    listing.condition ? listing.condition.replaceAll('_', ' ').toLowerCase() : '',
    value('mileage_km') ? `${value('mileage_km')} km` : '',
    value('transmission'),
    value('fuel'),
    value('engine_cc') ? `${value('engine_cc')} cc` : '',
    listing.price != null ? `LKR ${Number(listing.price).toLocaleString('en-LK')}` : '',
  ].filter(Boolean);
  const location = [listing.city, listing.district].filter(Boolean).join(', ');
  const lead = `${identity || title} for sale${location ? ` in ${location}` : ''} in Sri Lanka.`;
  const specificationCopy = specificationParts.length ? ` ${specificationParts.join(' · ')}.` : '';
  const description = listingSeoDescription(
    `${lead}.${specificationCopy} ${listing.description}`,
    enrichedTitle,
    listing.city,
    listing.district,
  );
  return { title: listingSeoTitle(enrichedTitle, listing.city, listing.district), description };
}

async function loadListing(slug: string) {
  const rows = await queryRows<ListingRow>(`SELECT CAST(l.id AS CHAR) AS id, CAST(l.user_id AS CHAR) AS ownerId,
      l.slug, l.title, l.description, l.price, l.status,
      l.item_condition AS \`condition\`, l.city, l.district, l.province,
      l.created_at AS createdAt, l.views_count AS viewsCount,
      l.dynamic_attributes AS attributes, l.contact_preference AS contactPreference,
      (SELECT li.image_url FROM listing_images li WHERE li.listing_id = l.id
       ORDER BY li.is_cover DESC, li.display_order ASC, li.id ASC LIMIT 1) AS imageUrl,
      (SELECT li.alt_text FROM listing_images li WHERE li.listing_id = l.id
       ORDER BY li.is_cover DESC, li.display_order ASC, li.id ASC LIMIT 1) AS imageAlt,
      c.name AS categoryName, c.slug AS categorySlug,
      sc.name AS subcategoryName, sc.slug AS subcategorySlug,
      u.full_name AS sellerName, u.is_email_verified AS sellerVerified,
      (mr.status = 'APPROVED') AS sellerMember,
      COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone,
      CASE WHEN mr.status = 'APPROVED' THEN ms.slug END AS shopSlug,
      CASE WHEN mr.status = 'APPROVED' THEN ms.name END AS shopName,
      CASE WHEN mr.status = 'APPROVED' THEN ms.logo_url END AS shopLogoUrl
    FROM listings l
    JOIN categories c ON c.id = l.category_id
    JOIN users u ON u.id = l.user_id
    LEFT JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
    LEFT JOIN member_shops ms ON ms.user_id = l.user_id AND ms.status = 'PUBLISHED'
    LEFT JOIN membership_requests mr ON mr.user_id = l.user_id AND mr.status = 'APPROVED'
    WHERE l.slug = ? AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP) LIMIT 1`, [slug]);
  return rows[0] ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  let listing: ListingRow | null = null;
  try {
    listing = await loadListing(params.slug);
  } catch (error) {
    console.error('Could not load listing metadata from MySQL.', error);
  }
  const demo = DEMO_LISTINGS.find((item) => item.slug === params.slug);
  const title = listing?.title ?? demo?.title;
  if (!title) return canonicalMetadata(`/listings/${params.slug}`, { title: 'Listing not found', robots: { index: false, follow: false } });
  const { title: seoTitle, description } = getListingSeoCopy(listing, title);
  const path = `/listings/${params.slug}`;
  const images = listing?.imageUrl
    ? [{ url: absoluteUrl(listing.imageUrl), alt: listing.imageAlt ?? title }]
    : (demo?.images?.map((image) => image.url) ?? []);
  return canonicalMetadata(path, {
    title: seoTitle,
    description,
    openGraph: { title: seoTitle, description, type: 'website', url: absoluteUrl(path), siteName: 'UpMart.lk', images },
    twitter: { card: 'summary_large_image', title: seoTitle, description, images },
    robots: listing?.status && listing.status !== 'ACTIVE'
      ? { index: false, follow: false }
      : demo ? { index: false, follow: false } : { index: true, follow: true },
  });
}

export default async function ListingPage({ params, searchParams }: Props) {
  const returnToValue = searchParams?.returnTo;
  const returnTo = typeof returnToValue === 'string'
    && (returnToValue === '/ads' || returnToValue.startsWith('/ads?'))
    ? returnToValue
    : '/ads';
  let found = null;
  try {
    found = await loadListing(params.slug);
  } catch (error) {
    console.error('Could not load listing from MySQL; checking sample listings.', error);
  }

  if (found) {
    const isInactive = found.status !== 'ACTIVE';
    if (isInactive) {
      const user = await getActiveUser();
      if (!user || (user.id !== String(found.ownerId) && user.role !== 'ADMIN')) notFound();
    }
    const imageRows = await queryRows<ListingImageRow>(
      `SELECT image_url AS url, alt_text AS altText FROM listing_images
       WHERE listing_id = ? ORDER BY is_cover DESC, display_order, id`,
      [found.id],
    );
    let attributes: unknown = found.attributes;
    if (typeof attributes === 'string') attributes = JSON.parse(attributes);
    const item: ListingDetailData = {
      id: String(found.id), slug: found.slug, title: found.title, description: found.description,
      status: found.status,
      price: found.price == null ? null : Number(found.price), condition: found.condition,
      city: found.city, district: found.district, province: found.province,
      createdAt: new Date(found.createdAt).toISOString(),
      category: { name: found.categoryName, slug: found.categorySlug },
      subcategory: found.subcategoryName ? { name: found.subcategoryName, slug: found.subcategorySlug ?? undefined } : null,
      images: imageRows, sellerName: found.sellerName, sellerId: String(found.ownerId), sellerVerified: Boolean(found.sellerVerified),
      sellerMember: Boolean(found.sellerMember),
      contactPhone: found.contactPhone, allowWhatsApp: ['WHATSAPP', 'BOTH'].includes(found.contactPreference),
      sellerShop: found.shopSlug && found.shopName
        ? { slug: found.shopSlug, name: found.shopName, logoUrl: found.shopLogoUrl }
        : null,
      viewsCount: Number(found.viewsCount),
      attributes: attributes && typeof attributes === 'object' && !Array.isArray(attributes)
        ? attributes as Record<string, unknown>
        : {},
      isDemo: false,
    };
    const productSchemaCategories = new Set([
      'vehicles', 'electronics', 'home-living', 'fashion', 'pets-animals', 'hobbies-sports',
    ]);
    const make = typeof item.attributes.make === 'string' ? item.attributes.make : undefined;
    const model = typeof item.attributes.model === 'string' ? item.attributes.model : undefined;
    const vehicleProperties = item.category.slug === 'vehicles'
      ? ['year', 'mileage_km', 'transmission', 'fuel', 'engine_cc']
        .flatMap((key) => {
          const value = item.attributes[key];
          return typeof value === 'string' || typeof value === 'number'
            ? [{ '@type': 'PropertyValue', name: key.replaceAll('_', ' '), value: String(value) }]
            : [];
        })
      : [];
    const jsonLd = item.category.slug && productSchemaCategories.has(item.category.slug) ? {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: item.title,
      description: truncateJson(item.description),
      ...(imageRows.length ? { image: imageRows.map((image) => absoluteUrl(image.url)) } : {}),
      category: item.category.name,
      ...(make ? { brand: { '@type': 'Brand', name: make } } : {}),
      ...(model ? { model } : {}),
      ...(vehicleProperties.length ? { additionalProperty: vehicleProperties } : {}),
      ...(item.status === 'ACTIVE' && item.price !== null ? {
        offers: {
          '@type': 'Offer',
          priceCurrency: 'LKR',
          price: item.price,
          availability: 'https://schema.org/InStock',
          url: absoluteUrl(`/listings/${item.slug}`),
        },
      } : {}),
    } : null;
    const breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: item.category.name, item: absoluteUrl(`/${item.category.slug}`) },
        { '@type': 'ListItem', position: 3, name: item.title, item: absoluteUrl(`/listings/${item.slug}`) },
      ],
    };
    return <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <ListingDetailClient item={{ ...item, returnTo }} />
    </>;
  }

  const demo = DEMO_LISTINGS.find((item) => item.slug === params.slug);
  if (!demo) notFound();
  const item: ListingDetailData = {
    id: demo.id, slug: demo.slug, title: demo.title, description: `${demo.title}. This sample listing demonstrates how a public UpMart product page appears. Connect the project to your MySQL database to publish and manage real seller listings.`,
    price: demo.price, condition: demo.condition ?? 'GOOD', city: demo.city, district: demo.district, province: '', createdAt: demo.createdAt,
    category: demo.category, subcategory: demo.subcategory, images: demo.images, sellerName: demo.sellerName ?? 'Sample seller', sellerVerified: false,
    contactPhone: demo.contactPhone, allowWhatsApp: demo.allowWhatsApp !== false, viewsCount: 0, attributes: getListingAttributes(demo.dynamicAttributes), isDemo: true,
  };
  return <ListingDetailClient item={{ ...item, returnTo }} />;
}
