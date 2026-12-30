import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import type { RowDataPacket } from 'mysql2/promise';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import { absoluteUrl, canonicalMetadata } from '@/lib/seo';
import { buildListingFilters, resolveCategoryLanding, type CategoryLanding } from '@/lib/seo-landings';

type Props = { params: { category: string } };
const INDEXABLE_INVENTORY_MINIMUM = 3;

async function loadLanding(categorySlug: string) {
  if (!isDatabaseConfigured()) return null;
  const landing = await resolveCategoryLanding(categorySlug);
  if (!landing) return null;
  const filter = buildListingFilters(landing);
  const counts = await queryRows<RowDataPacket & { total: number }>(
    `SELECT COUNT(*) AS total FROM listings l WHERE ${filter.sql}`,
    filter.values,
  );
  return { landing, count: Number(counts[0]?.total ?? 0) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await loadLanding(params.category);
  if (!result) return canonicalMetadata(`/${params.category}`, { title: 'Category not found', robots: { index: false, follow: false } });
  const { landing, count } = result;
  const isSubcategory = Boolean(landing.subcategoryId);
  const name = landing.pathSlug === 'suvs' ? 'SUVs'
    : landing.electricOnly ? 'Electric Vehicles'
    : landing.pathSlug === 'used-cars' ? 'Used Cars'
      : landing.pathSlug === 'new-cars' ? 'New Cars'
        : isSubcategory ? landing.subcategoryName! : landing.categoryName;
  const path = `/${landing.pathSlug}`;
  const description = isSubcategory
    ? `Browse ${name.toLowerCase()} listings across Sri Lanka. Compare current ads, photos and asking prices on UpMart.lk.`
    : landing.categoryDescription || `Browse active ${name.toLowerCase()} ads across Sri Lanka on UpMart.lk.`;
  const title = landing.pathSlug === 'suvs'
    ? 'SUVs for Sale in Sri Lanka | UpMart.lk'
    : isSubcategory ? `${name} for Sale in Sri Lanka | UpMart.lk` : `${name} Ads in Sri Lanka | UpMart.lk`;
  return canonicalMetadata(path, {
    title,
    description,
    openGraph: { title, description, type: 'website', url: absoluteUrl(path), siteName: 'UpMart.lk' },
    twitter: { card: 'summary_large_image', title, description },
    robots: count >= INDEXABLE_INVENTORY_MINIMUM ? { index: true, follow: true } : { index: false, follow: true },
  });
}

async function getSubcategoryLinks(landing: CategoryLanding) {
  if (landing.subcategoryId) return [];
  return queryRows<RowDataPacket & { name: string; slug: string }>(
    `SELECT name,slug FROM subcategories WHERE category_id=? AND is_active=TRUE
     ORDER BY display_order,name`,
    [landing.categoryId],
  );
}

export default async function CategoryPage({ params }: Props) {
  const result = await loadLanding(params.category);
  if (!result) notFound();
  const { landing, count } = result;
  if (landing.condition) permanentRedirect(`/cars/${landing.pathSlug}`);
  const filter = buildListingFilters(landing);
  const listings = await queryRows<RowDataPacket>(
    `SELECT CAST(l.id AS CHAR) AS id,l.slug,l.title,l.price,l.city,l.district,
      l.created_at AS createdAt,l.item_condition AS \`condition\`,l.dynamic_attributes AS dynamicAttributes,
      c.name AS categoryName,c.slug AS categorySlug,sc.name AS subcategoryName,sc.slug AS subcategorySlug,
      u.full_name AS sellerName,COALESCE(u.whatsapp_number,u.phone_number) AS contactPhone,
      EXISTS (SELECT 1 FROM membership_requests mr WHERE mr.user_id = l.user_id AND mr.status = 'APPROVED') AS isMember,
      (l.contact_preference IN ('WHATSAPP','BOTH')) AS allowWhatsApp,
      (SELECT li.image_url FROM listing_images li WHERE li.listing_id=l.id
       ORDER BY li.is_cover DESC,li.display_order,li.id LIMIT 1) AS imageUrl
    FROM listings l JOIN categories c ON c.id=l.category_id
    LEFT JOIN subcategories sc ON sc.id=l.subcategory_id AND sc.category_id=l.category_id
    JOIN users u ON u.id=l.user_id
    WHERE ${filter.sql}
    ORDER BY l.created_at DESC LIMIT 36`,
    filter.values,
  );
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
  const subcategories = await getSubcategoryLinks(landing);
  const name = landing.pathSlug === 'suvs' ? 'SUVs'
    : landing.electricOnly ? 'Electric Vehicles'
    : landing.pathSlug === 'used-cars' ? 'Used Cars'
      : landing.pathSlug === 'new-cars' ? 'New Cars'
        : landing.subcategoryName ?? landing.categoryName;
  const canonicalPath = `/${landing.pathSlug}`;
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      ...landing.subcategoryName ? [
        { '@type': 'ListItem', position: 2, name: landing.categoryName, item: absoluteUrl(`/${landing.categorySlug}`) },
        { '@type': 'ListItem', position: 3, name, item: absoluteUrl(canonicalPath) },
      ] : [
        { '@type': 'ListItem', position: 2, name, item: absoluteUrl(canonicalPath) },
      ],
    ],
  };
  return <div className="container-page py-10 sm:py-14">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
    <nav aria-label="Breadcrumb" className="text-xs text-slate-500"><Link href="/">Home</Link>{landing.subcategoryName && <><span className="mx-2">/</span><Link href={`/${landing.categorySlug}`}>{landing.categoryName}</Link></>}<span className="mx-2">/</span><span>{name}</span></nav>
    <h1 className="mt-5 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">{name} {landing.subcategoryName ? 'for sale' : 'ads'} in Sri Lanka</h1>
    <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{landing.subcategoryName
      ? `Browse active ${name.toLowerCase()} listings from sellers across Sri Lanka.`
      : landing.categoryDescription || `Browse active ${name.toLowerCase()} listings from sellers across Sri Lanka.`}</p>
    {subcategories.length > 0 && <nav aria-label={`${landing.categoryName} categories`} className="mt-5 flex flex-wrap gap-2">{subcategories.map((subcategory) => {
      const alias = subcategory.slug === 'vans-buses' ? 'vans' : subcategory.slug;
      return <Link key={subcategory.slug} href={`/${alias}`} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:border-amber-300">{subcategory.name}</Link>;
    })}</nav>}
    {count < INDEXABLE_INVENTORY_MINIMUM && <p className="mt-6 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">This page is kept out of search results until it has enough active listings to be useful.</p>}
    {items.length === 0
      ? <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No active listings in this category right now.</p>
      : <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} />)}</div>}
  </div>;
}
