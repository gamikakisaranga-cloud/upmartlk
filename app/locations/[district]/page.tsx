import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { RowDataPacket } from 'mysql2/promise';
import { ALL_DISTRICTS } from '@/lib/locations';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import { absoluteUrl, canonicalMetadata } from '@/lib/seo';

function districtSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export async function generateMetadata({ params }: { params: { district: string } }): Promise<Metadata> {
  const district = ALL_DISTRICTS.find((name) => districtSlug(name) === params.district);
  if (!district) return canonicalMetadata(`/locations/${params.district}`, { title: 'Location not found', robots: { index: false, follow: false } });
  const counts = isDatabaseConfigured()
    ? await queryRows<RowDataPacket & { total: number }>(
      `SELECT COUNT(*) AS total FROM listings WHERE district=? AND status='ACTIVE'
       AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)`,
      [district],
    )
    : [];
  const total = Number(counts[0]?.total ?? 0);
  const path = `/locations/${districtSlug(district)}`;
  const title = `Ads in ${district}, Sri Lanka | UpMart.lk`;
  const description = `Browse active classifieds, vehicles, property, electronics and jobs in ${district}, Sri Lanka on UpMart.lk.`;
  return canonicalMetadata(path, {
    title,
    description,
    openGraph: { title, description, type: 'website', url: absoluteUrl(path), siteName: 'UpMart.lk' },
    twitter: { card: 'summary_large_image', title, description },
    robots: total >= 3 ? { index: true, follow: true } : { index: false, follow: true },
  });
}

export default async function LocationPage({ params }: { params: { district: string } }) {
  const district = ALL_DISTRICTS.find((name) => districtSlug(name) === params.district);
  if (!district) notFound();
  let listings: RowDataPacket[] = [];
  if (isDatabaseConfigured()) {
    listings = await queryRows<RowDataPacket>(
      `SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.price, l.city, l.district,
        l.created_at AS createdAt, l.item_condition AS \`condition\`, l.dynamic_attributes AS dynamicAttributes,
        c.name AS categoryName, c.slug AS categorySlug,
        sc.name AS subcategoryName, sc.slug AS subcategorySlug,
        u.full_name AS sellerName, COALESCE(u.whatsapp_number,u.phone_number) AS contactPhone,
        EXISTS (SELECT 1 FROM membership_requests mr WHERE mr.user_id = l.user_id AND mr.status = 'APPROVED') AS isMember,
        (l.contact_preference IN ('WHATSAPP','BOTH')) AS allowWhatsApp,
        (SELECT li.image_url FROM listing_images li WHERE li.listing_id=l.id
         ORDER BY li.is_cover DESC, li.display_order, li.id LIMIT 1) AS imageUrl
      FROM listings l JOIN categories c ON c.id=l.category_id
      LEFT JOIN subcategories sc ON sc.id=l.subcategory_id AND sc.category_id=l.category_id
      JOIN users u ON u.id=l.user_id
      WHERE l.district=? AND l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
      ORDER BY l.created_at DESC LIMIT 36`,
      [district],
    );
  }
  if (!listings.length) notFound();
  const items: ListingCardData[] = listings.map((listing) => ({
    id: String(listing.id), slug: listing.slug, title: listing.title,
    price: listing.price == null ? null : Number(listing.price), city: listing.city, district: listing.district,
    createdAt: new Date(listing.createdAt).toISOString(),
    category: { name: listing.categoryName, slug: listing.categorySlug },
    subcategory: listing.subcategoryName ? { name: listing.subcategoryName, slug: listing.subcategorySlug } : undefined,
    dynamicAttributes: listing.dynamicAttributes, images: listing.imageUrl ? [{ url: listing.imageUrl }] : [],
    condition: listing.condition, sellerName: listing.sellerName, contactPhone: listing.contactPhone,
    isMember: Boolean(listing.isMember),
    allowWhatsApp: Boolean(listing.allowWhatsApp), isDemo: false,
  }));
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Sri Lanka', item: absoluteUrl('/locations/') },
      { '@type': 'ListItem', position: 3, name: district, item: absoluteUrl(`/locations/${districtSlug(district)}`) },
    ],
  };
  return <div className="container-page py-10 sm:py-14">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
    <nav aria-label="Breadcrumb" className="text-xs text-slate-500"><Link href="/">Home</Link><span className="mx-2">/</span><span>Sri Lanka</span><span className="mx-2">/</span><span>{district}</span></nav>
    <h1 className="mt-5 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">Ads in {district}, Sri Lanka</h1>
    <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">Discover active listings from sellers in {district} District.</p>
    {items.length === 0
      ? <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No active listings in {district} right now.</p>
      : <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} />)}</div>}
  </div>;
}
