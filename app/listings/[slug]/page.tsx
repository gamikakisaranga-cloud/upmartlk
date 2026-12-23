import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { execute, queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';
import { DEMO_LISTINGS } from '@/lib/demo-listings';
import { ListingDetailClient, type ListingDetailData } from '@/components/listing-detail-client';
import { getActiveUser } from '@/lib/auth';
import { getListingAttributes } from '@/lib/listing-display';

export const dynamic = 'force-dynamic';

type Props = { params: { slug: string }; searchParams?: { returnTo?: string | string[] } };
type ListingImageRow = RowDataPacket & { url: string; altText: string | null };

async function loadListing(slug: string) {
  const rows = await queryRows(`SELECT CAST(l.id AS CHAR) AS id, CAST(l.user_id AS CHAR) AS ownerId,
      l.slug, l.title, l.description, l.price, l.status,
      l.item_condition AS \`condition\`, l.city, l.district, l.province,
      l.created_at AS createdAt, l.views_count AS viewsCount,
      l.dynamic_attributes AS attributes, l.contact_preference AS contactPreference,
      c.name AS categoryName, c.slug AS categorySlug,
      sc.name AS subcategoryName, sc.slug AS subcategorySlug,
      u.full_name AS sellerName, u.is_email_verified AS sellerVerified,
      COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone
    FROM listings l
    JOIN categories c ON c.id = l.category_id
    JOIN users u ON u.id = l.user_id
    LEFT JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
    WHERE l.slug = ? AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP) LIMIT 1`, [slug]);
  return rows[0];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  let listing = null;
  try {
    listing = await loadListing(params.slug);
  } catch (error) {
    console.error('Could not load listing metadata from MySQL.', error);
  }
  const demo = DEMO_LISTINGS.find((item) => item.slug === params.slug);
  const title = listing?.title ?? demo?.title ?? 'Listing not found';
  return { title, description: listing?.description.slice(0, 155) ?? (demo ? `Discover ${demo.title} on UpMart.lk.` : 'Explore listings on UpMart.lk.') };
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
    } else {
      await execute('UPDATE listings SET views_count = views_count + 1 WHERE id = ?', [found.id]);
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
      subcategory: found.subcategoryName ? { name: found.subcategoryName, slug: found.subcategorySlug } : null,
      images: imageRows, sellerName: found.sellerName, sellerId: String(found.ownerId), sellerVerified: Boolean(found.sellerVerified),
      contactPhone: found.contactPhone, allowWhatsApp: ['WHATSAPP', 'BOTH'].includes(found.contactPreference),
      viewsCount: Number(found.viewsCount) + 1,
      attributes: attributes && typeof attributes === 'object' && !Array.isArray(attributes)
        ? attributes as Record<string, unknown>
        : {},
      isDemo: false,
    };
    return <ListingDetailClient item={{ ...item, returnTo }} />;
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
