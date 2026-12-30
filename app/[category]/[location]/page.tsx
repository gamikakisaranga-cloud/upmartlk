import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { notFound } from 'next/navigation';
import type { RowDataPacket } from 'mysql2/promise';
import { ALL_DISTRICTS } from '@/lib/locations';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import { absoluteUrl, canonicalMetadata } from '@/lib/seo';
import { buildListingFilters, resolveCategoryLanding, resolveSubcategory, resolveVehicleFacet, type CategoryLanding, type VehicleFacet } from '@/lib/seo-landings';

type Props = { params: { category: string; location: string } };
type Facet = {
  landing: CategoryLanding;
  district: string | null;
  vehicle: VehicleFacet | null;
  label: string;
  kind: 'subcategory' | 'district' | 'vehicle' | 'condition';
};
const INDEXABLE_INVENTORY_MINIMUM = 3;

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function resolveFacet(categorySlug: string, facetSlug: string): Promise<Facet | null> {
  const base = await resolveCategoryLanding(categorySlug);
  if (!base) return null;

  const district = ALL_DISTRICTS.find((name) => slugify(name) === facetSlug);
  if (district) return { landing: base, district, vehicle: null, label: district, kind: 'district' };

  const matchingSubcategory = await resolveSubcategory(base, facetSlug);
  if (matchingSubcategory) {
    return { landing: matchingSubcategory, district: null, vehicle: null, label: matchingSubcategory.subcategoryName!, kind: 'subcategory' };
  }

  const conditionLanding = await resolveCategoryLanding(facetSlug);
  if (conditionLanding?.subcategoryId && conditionLanding.subcategoryId === base.subcategoryId && (conditionLanding.condition || conditionLanding.electricOnly)) {
    const label = facetSlug === 'used-cars' ? 'Used cars' : facetSlug === 'new-cars' ? 'New cars' : 'Electric vehicles';
    return { landing: conditionLanding, district: null, vehicle: null, label, kind: 'condition' };
  }

  if (base.categorySlug === 'vehicles') {
    const vehicle = await resolveVehicleFacet(facetSlug, base.subcategorySlug);
    if (vehicle) return { landing: base, district: null, vehicle, label: vehicle.label, kind: 'vehicle' };
  }
  return null;
}

async function loadFacet(params: Props['params']) {
  if (!isDatabaseConfigured()) return null;
  const facet = await resolveFacet(params.category, params.location);
  if (!facet) return null;
  const filter = buildListingFilters(facet.landing, { district: facet.district ?? undefined, vehicleFacet: facet.vehicle });
  const rows = await queryRows<RowDataPacket & { total: number }>(
    `SELECT COUNT(*) AS total FROM listings l WHERE ${filter.sql}`,
    filter.values,
  );
  return { facet, count: Number(rows[0]?.total ?? 0), filter };
}

function pageTitle(facet: Facet) {
  if (facet.kind === 'district') return `${facet.landing.subcategoryName ?? facet.landing.categoryName} in ${facet.label}, Sri Lanka | UpMart.lk`;
  if (facet.kind === 'vehicle') return `${facet.label} for Sale in Sri Lanka | UpMart.lk`;
  if (facet.kind === 'condition') return `${facet.label} in Sri Lanka | UpMart.lk`;
  return `${facet.label} in ${facet.landing.categoryName} | UpMart.lk`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await loadFacet(params);
  const path = `/${params.category}/${params.location}`;
  if (!result) return canonicalMetadata(path, { title: 'Page not found', robots: { index: false, follow: false } });
  const { facet, count } = result;
  const description = facet.kind === 'district'
    ? `Browse active ${facet.landing.subcategoryName ?? facet.landing.categoryName} ads in ${facet.label}, Sri Lanka on UpMart.lk.`
    : facet.kind === 'vehicle'
      ? `Browse active ${facet.label} listings in Sri Lanka. Compare seller listings, photos and asking prices on UpMart.lk.`
      : `Browse active ${facet.label.toLowerCase()} listings in Sri Lanka on UpMart.lk.`;
  const title = pageTitle(facet);
  return canonicalMetadata(path, {
    title,
    description,
    openGraph: { title, description, type: 'website', url: absoluteUrl(path), siteName: 'UpMart.lk' },
    twitter: { card: 'summary_large_image', title, description },
    robots: count >= INDEXABLE_INVENTORY_MINIMUM ? { index: true, follow: true } : { index: false, follow: true },
  });
}

export default async function CategoryFacetPage({ params }: Props) {
  const result = await loadFacet(params);
  if (!result || (result.facet.kind === 'district' && result.count === 0)) notFound();
  const { facet, count, filter } = result;
  const vehicleAliases: Record<string, string> = {
    cars: 'cars',
    'vans-buses': 'vans',
    motorcycles: 'motorcycles',
    'three-wheelers': 'three-wheelers',
    trucks: 'trucks',
  };
  if (facet.kind === 'subcategory' && facet.landing.categorySlug === 'vehicles' && facet.landing.subcategorySlug && vehicleAliases[facet.landing.subcategorySlug]) {
    permanentRedirect(`/${vehicleAliases[facet.landing.subcategorySlug]}`);
  }
  if (facet.kind === 'condition' && facet.landing.electricOnly) permanentRedirect('/electric-vehicles');
  const listings = await queryRows<RowDataPacket>(
    `SELECT CAST(l.id AS CHAR) AS id,l.slug,l.title,l.price,l.city,l.district,l.created_at AS createdAt,
      l.item_condition AS \`condition\`,l.dynamic_attributes AS dynamicAttributes,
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
  const categoryName = facet.landing.subcategoryName ?? facet.landing.categoryName;
  const title = facet.kind === 'district'
    ? `${categoryName} in ${facet.label}, Sri Lanka`
    : facet.kind === 'vehicle' || facet.kind === 'condition'
      ? `${facet.label} for sale in Sri Lanka`
      : `${facet.label} in ${facet.landing.categoryName}`;
  const href = `/${params.category}/${params.location}`;
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: categoryName, item: absoluteUrl(`/${facet.landing.pathSlug}`) },
      { '@type': 'ListItem', position: 3, name: facet.label, item: absoluteUrl(href) },
    ],
  };
  return <div className="container-page py-10 sm:py-14">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
    <nav aria-label="Breadcrumb" className="text-xs text-slate-500"><Link href="/">Home</Link><span className="mx-2">/</span><Link href={`/${facet.landing.pathSlug}`}>{categoryName}</Link><span className="mx-2">/</span><span>{facet.label}</span></nav>
    <h1 className="mt-5 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">{title}</h1>
    <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">Browse current listings from sellers in Sri Lanka. Each result links to its full advertisement and seller information.</p>
    {count < INDEXABLE_INVENTORY_MINIMUM && <p className="mt-6 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">This filtered page is not indexed until there are enough active matching listings.</p>}
    {items.length > 0
      ? <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} />)}</div>
      : <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No active matching listings right now.</p>}
  </div>;
}
