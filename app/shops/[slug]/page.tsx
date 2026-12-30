import { notFound } from 'next/navigation';
import { BadgeCheck, Clock3, MapPin, MessageCircle, Phone, Search, Store, X } from 'lucide-react';
import type { RowDataPacket } from 'mysql2/promise';
import Link from 'next/link';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { isShopOpen, parseShopHours, SHOP_DAYS, type ShopHours } from '@/lib/member-shop';
import { queryRows } from '@/lib/mysql';
import { getListingAttributes } from '@/lib/listing-display';
import type { Metadata } from 'next';
import { canonicalMetadata, truncateMeta } from '@/lib/seo';
import { ShopViewCounter } from '@/components/shop-view-counter';
import { searchTokenRegex, tokenizeSearchQuery } from '@/lib/search';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const rows = await queryRows<RowDataPacket & { name: string; description: string }>(
    `SELECT s.name,s.description FROM member_shops s
     JOIN users u ON u.id=s.user_id AND u.is_active=TRUE
     WHERE s.slug=? AND s.status='PUBLISHED' LIMIT 1`,
    [params.slug],
  );
  const shop = rows[0];
  if (!shop) return canonicalMetadata(`/shops/${params.slug}`, { title: 'Shop not found', robots: { index: false, follow: false } });
  return canonicalMetadata(`/shops/${params.slug}`, {
    title: `${shop.name} | UpMart.lk`,
    description: truncateMeta(shop.description, 160),
  });
}

type PublicShopRow = RowDataPacket & {
  id: string;
  userId: string;
  slug: string;
  name: string;
  description: string;
  location: string;
  contactPhone: string;
  whatsappNumber: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  openingHours: unknown;
  viewsCount: number;
  memberSince: Date | string | null;
};

type ShopListingRow = RowDataPacket & {
  id: string;
  slug: string;
  title: string;
  price: number | null;
  city: string;
  district: string;
  createdAt: Date | string;
  categoryName: string;
  categorySlug: string;
  subcategoryName: string | null;
  subcategorySlug: string | null;
  imageUrl: string | null;
  condition: string;
  dynamicAttributes: unknown;
  contactPhone: string | null;
  contactPreference: string;
};

function formatShopHours(hours: ShopHours, key: (typeof SHOP_DAYS)[number]['key']) {
  const schedule = hours[key];
  return schedule.closed ? 'Closed' : `${schedule.open}–${schedule.close}`;
}

export default async function PublicShopPage({
  params,
  searchParams = {},
}: {
  params: { slug: string };
  searchParams?: { q?: string | string[] };
}) {
  const rawQuery = Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q;
  const query = rawQuery?.trim().slice(0, 120) ?? '';
  const searchTokens = tokenizeSearchQuery(query);
  const rows = await queryRows<PublicShopRow>(
    `SELECT CAST(s.id AS CHAR) AS id, CAST(s.user_id AS CHAR) AS userId, s.slug, s.name,
        s.description, s.location, s.contact_phone AS contactPhone,
        s.whatsapp_number AS whatsappNumber, s.logo_url AS logoUrl, s.cover_url AS coverUrl,
        s.opening_hours AS openingHours, s.views_count AS viewsCount,
        m.reviewed_at AS memberSince
      FROM member_shops s
      JOIN users u ON u.id = s.user_id AND u.is_active = TRUE
      JOIN membership_requests m ON m.user_id = s.user_id AND m.status = 'APPROVED'
      WHERE s.slug = ? AND s.status = 'PUBLISHED' LIMIT 1`,
    [params.slug],
  );
  const row = rows[0];
  if (!row) notFound();

  const hours = parseShopHours(row.openingHours);
  const searchFilter = query
    ? searchTokens.length
      ? `AND ${searchTokens.map(() => `(l.title REGEXP ? OR l.description REGEXP ? OR c.name REGEXP ? OR sc.name REGEXP ?)`).join(' AND ')}`
      : 'AND 1 = 0'
    : '';
  const titleSearchOrder = searchTokens.map(() => 'l.title REGEXP ?').join(' AND ');
  const listingValues = [
    row.userId,
    ...searchTokens.flatMap((token) => {
      const pattern = searchTokenRegex(token);
      return [pattern, pattern, pattern, pattern];
    }),
    ...(query && searchTokens.length ? searchTokens.map(searchTokenRegex) : []),
  ];
  const listings = await queryRows<ShopListingRow>(
    `SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.price, l.city, l.district,
        l.created_at AS createdAt, l.item_condition AS \`condition\`,
        l.dynamic_attributes AS dynamicAttributes,
        c.name AS categoryName, c.slug AS categorySlug,
        sc.name AS subcategoryName, sc.slug AS subcategorySlug,
        (SELECT li.image_url FROM listing_images li
         WHERE li.listing_id = l.id ORDER BY li.is_cover DESC, li.display_order, li.id LIMIT 1) AS imageUrl,
        COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone,
        l.contact_preference AS contactPreference
      FROM listings l
      JOIN categories c ON c.id = l.category_id
      LEFT JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
      JOIN users u ON u.id = l.user_id
      WHERE l.user_id = ? AND l.status = 'ACTIVE'
        AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
        ${searchFilter}
      ORDER BY ${query && searchTokens.length ? `CASE WHEN (${titleSearchOrder}) THEN 0 ELSE 1 END, ` : ''}l.created_at DESC
      LIMIT 24`,
    listingValues,
  );
  const shop = { ...row, viewsCount: Number(row.viewsCount), openingHours: hours };
  const items: ListingCardData[] = listings.map((listing) => {
    const createdAt = new Date(listing.createdAt);
    return {
      id: String(listing.id),
      slug: listing.slug,
      title: listing.title,
      price: listing.price == null ? null : Number(listing.price),
      city: listing.city,
      district: listing.district,
      createdAt: createdAt.toISOString(),
      category: { name: listing.categoryName, slug: listing.categorySlug },
      subcategory: listing.subcategoryName ? { name: listing.subcategoryName, slug: listing.subcategorySlug ?? undefined } : undefined,
      images: listing.imageUrl ? [{ url: listing.imageUrl }] : [],
      condition: listing.condition,
      dynamicAttributes: getListingAttributes(listing.dynamicAttributes),
      isMember: true,
      contactPhone: listing.contactPhone,
      allowWhatsApp: ['WHATSAPP', 'BOTH'].includes(listing.contactPreference),
      sellerName: shop.name,
    };
  });
  const whatsappDigits = shop.whatsappNumber?.replace(/\D/g, '').replace(/^0/, '94');

  return <div className="container-page py-8 sm:py-12">
    <section className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_16px_50px_rgba(30,35,42,.07)]">
      <div className="group relative h-52 overflow-hidden bg-gradient-to-br from-[#252B33] via-[#3A3F46] to-[#785A09] sm:h-72">
        {shop.coverUrl && <img src={shop.coverUrl} alt={`${shop.name} cover`} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#171A1F]/75 via-[#171A1F]/10 to-transparent" />
        <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#1E232A]/45 px-3 py-2 text-[11px] font-extrabold text-white shadow-sm backdrop-blur-md sm:left-8 sm:top-7">
          <BadgeCheck size={15} className="text-brand" /> UpMart member shop
        </div>
        <div className="absolute bottom-5 left-5 flex items-center gap-2 text-xs font-bold text-white/90 sm:bottom-7 sm:left-8"><MapPin size={15} />{shop.location}</div>
      </div>
      <div className="p-5 sm:p-8">
        <div className="relative z-10 -mt-8 flex flex-wrap items-end justify-between gap-4 sm:-mt-12">
          <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[26px] border-4 border-white bg-white p-2 shadow-[0_10px_28px_rgba(30,35,42,.16)] sm:h-36 sm:w-36">
            {shop.logoUrl ? <img src={shop.logoUrl} alt={`${shop.name} logo`} className="h-full w-full rounded-[18px] object-contain" /> : <Store size={38} className="text-amber-700" />}
          </div>
          <span className={`mb-1 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-extrabold shadow-sm ${isShopOpen(hours) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
            <span className={`h-2 w-2 rounded-full ${isShopOpen(hours) ? 'bg-emerald-500' : 'bg-slate-400'}`} />{isShopOpen(hours) ? 'Open now' : 'Closed now'}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-black tracking-[-.055em] text-mart sm:text-4xl">{shop.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-slate-500"><MapPin size={15} className="text-amber-700" />{shop.location}</p>
            <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-7 text-slate-600">{shop.description}</p>
          </div>
          <ShopViewCounter slug={shop.slug} initialViewsCount={shop.viewsCount} />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <a href={`tel:${shop.contactPhone.replace(/[^\d+]/g, '')}`} className="btn-primary"><Phone size={16} /> Call shop</a>
          {whatsappDigits && <a href={`https://wa.me/${whatsappDigits}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-100 bg-[#ECF9F0] px-4 py-3 text-sm font-extrabold text-[#188347] transition hover:border-emerald-200 hover:bg-[#DDF4E5]"><MessageCircle size={17} /> WhatsApp</a>}
          {shop.memberSince && <span className="ml-auto inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-500"><BadgeCheck size={15} className="text-blue-600" /> Member since {new Date(shop.memberSince).toLocaleDateString('en-LK', { month: 'long', year: 'numeric' })}</span>}
        </div>
        <details className="group mt-5 border-t border-slate-100 pt-4">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-xl px-2 py-2 text-sm font-extrabold text-mart transition hover:bg-slate-50"><Clock3 size={16} className="text-amber-700" /> Opening hours <span className="text-xs font-semibold text-slate-400 group-open:hidden">View schedule</span><span className="hidden text-xs font-semibold text-slate-400 group-open:inline">Hide schedule</span></summary>
          <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">{SHOP_DAYS.map(({ key, label }) => <p key={key} className="flex justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3"><span>{label}</span><span className="font-bold">{formatShopHours(hours, key)}</span></p>)}</div>
        </details>
      </div>
    </section>

    <section id="shop-listings" className="mt-10 scroll-mt-24 sm:mt-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div><p className="section-kicker">Shop collection</p><h2 className="mt-2 text-2xl font-black tracking-[-.045em] text-mart sm:text-3xl">Latest from {shop.name}</h2><p className="mt-2 text-sm text-slate-500">Browse the items currently available from this shop.</p></div>
        <form action={`/shops/${shop.slug}#shop-listings`} method="get" role="search" className="flex w-full max-w-md items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_3px_14px_rgba(30,35,42,.035)]">
          <Search size={17} className="ml-2 shrink-0 text-slate-400" />
          <input type="search" name="q" defaultValue={query} placeholder="Search this shop's listings" aria-label="Search this shop's listings" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-base outline-none sm:text-sm" />
          {query && <Link href={`/shops/${shop.slug}#shop-listings`} aria-label="Clear shop search" className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-mart"><X size={15} /></Link>}
          <button type="submit" className="rounded-xl bg-mart px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-black">Search</button>
        </form>
      </div>
      {query && <p className="mb-4 text-xs text-slate-500">Showing matches for <strong className="font-extrabold text-mart">“{query}”</strong> · {items.length} listing{items.length === 1 ? '' : 's'} shown</p>}
      {items.length === 0
        ? query
          ? <div className="rounded-[26px] border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Search size={23} /></span><h3 className="mt-4 font-extrabold text-mart">No matching listings</h3><p className="mt-2 text-sm text-slate-500">Try another search in {shop.name}.</p><Link href={`/shops/${shop.slug}#shop-listings`} className="btn-secondary mt-5">Clear search</Link></div>
          : <div className="rounded-[26px] border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Store size={24} /></span><h3 className="mt-4 font-extrabold text-mart">The shelves are being stocked</h3><p className="mt-2 text-sm text-slate-500">This shop has no active listings right now. Check back soon.</p></div>
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} returnTo={`/shops/${shop.slug}`} />)}</div>}
    </section>
  </div>;
}
