import Link from 'next/link';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, CarFront, CheckCircle2, CirclePlus, Laptop, Search, ShieldCheck, Shirt, Sofa, Sparkles, Zap, type LucideIcon } from 'lucide-react';
import { queryRows, isDatabaseConfigured } from '@/lib/mysql';
import { DEMO_LISTINGS, type ListingCardData } from '@/lib/demo-listings';
import { CategoryGrid, type CategorySummary } from '@/components/category-grid';
import { ListingCard } from '@/components/listing-card';
import { SortSelect } from '@/components/sort-select';
import { HomeHeroIllustration } from '@/components/home-hero-illustration';
import { TranslatedText } from '@/components/translated-text';
import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';
import type { TranslationKey } from '@/lib/i18n';
import { matchesSearchText, tokenizeSearchQuery } from '@/lib/search';

export async function generateMetadata({ searchParams = {} }: { searchParams?: SearchParams }): Promise<Metadata> {
  const hasFilters = Boolean(first(searchParams.q) || first(searchParams.category) || first(searchParams.district));
  return canonicalMetadata('/', {
    title: 'UpMart.lk — Find it. Sell it. Move up.',
    description: 'Buy and sell vehicles, property, electronics, fashion, jobs and more across Sri Lanka on UpMart.lk.',
    robots: hasFilters ? { index: false, follow: true } : { index: true, follow: true },
  });
}

export const dynamic = 'force-dynamic';

type SearchParams = { [key: string]: string | string[] | undefined };
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

function filterDemo(params: SearchParams) {
  const q = (first(params.q) ?? '').trim().toLowerCase();
  const queryTokens = tokenizeSearchQuery(q);
  const category = first(params.category) ?? '';
  const district = (first(params.district) ?? '').toLowerCase();
  let items = DEMO_LISTINGS.filter((item) => (!q || matchesSearchText(`${item.title} ${item.city} ${item.district} ${item.category.name} ${item.subcategory?.name ?? ''}`, queryTokens)) && (!category || item.category.slug === category) && (!district || item.district.toLowerCase().includes(district) || item.city.toLowerCase().includes(district)));
  const sort = first(params.sort) ?? 'newest';
  if (sort === 'price_asc') items = [...items].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
  if (sort === 'price_desc') items = [...items].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  return items;
}

const demoCategoryCounts = DEMO_LISTINGS.reduce<Record<string, number>>((counts, item) => {
  const slug = item.category.slug;
  if (slug) counts[slug] = (counts[slug] ?? 0) + 1;
  return counts;
}, {});

async function loadListings(params: SearchParams): Promise<{ items: ListingCardData[]; demoMode: boolean; configured: boolean; categoryCounts: Record<string, number>; categories: CategorySummary[] | null }> {
  const configured = isDatabaseConfigured();
  if (!configured) return { items: filterDemo(params), demoMode: true, configured: false, categoryCounts: demoCategoryCounts, categories: null };
  try {
    const q = first(params.q)?.trim().slice(0, 120);
    const category = first(params.category);
    const district = first(params.district);
    const sort = first(params.sort) ?? 'newest';
    const clauses = ['l.status = ?', '(l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)'];
    const values: (string | number)[] = ['ACTIVE'];
    if (q) {
      clauses.push('(l.title LIKE ? OR l.description LIKE ? OR l.city LIKE ? OR l.district LIKE ?)');
      values.push(...Array(4).fill(`%${q}%`));
    }
    if (category) {
      clauses.push('c.slug = ?');
      values.push(category);
    }
    if (district) {
      clauses.push('l.district LIKE ?');
      values.push(`%${district}%`);
    }
    const orderBy = sort === 'price_asc' ? 'l.price ASC' : sort === 'price_desc' ? 'l.price DESC' : sort === 'popular' ? 'l.views_count DESC' : 'l.created_at DESC';
    const [data, categoryRows] = await Promise.all([
      queryRows(`SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.price, l.city, l.district,
          l.created_at AS createdAt, l.item_condition AS \`condition\`, c.name AS categoryName,
          c.slug AS categorySlug, sc.name AS subcategoryName, sc.slug AS subcategorySlug,
          l.dynamic_attributes AS dynamicAttributes,
          u.full_name AS sellerName,
          EXISTS (SELECT 1 FROM membership_requests mr WHERE mr.user_id = l.user_id AND mr.status = 'APPROVED') AS isMember,
          COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone,
          (l.contact_preference IN ('WHATSAPP', 'BOTH')) AS allowWhatsApp,
          (SELECT JSON_OBJECT('url', li.image_url, 'altText', li.alt_text)
             FROM listing_images li WHERE li.listing_id = l.id
             ORDER BY li.is_cover DESC, li.display_order ASC, li.id ASC LIMIT 1) AS image
        FROM listings l
        JOIN categories c ON c.id = l.category_id
        JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
        JOIN users u ON u.id = l.user_id
        WHERE ${clauses.join(' AND ')}
        ORDER BY ${orderBy}
        LIMIT 12`, values),
      queryRows(`SELECT c.name, c.slug, c.description, COUNT(l.id) AS listingCount
        FROM categories c LEFT JOIN listings l ON l.category_id = c.id AND l.status = ?
          AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
        WHERE c.is_active = TRUE
        GROUP BY c.id, c.name, c.slug, c.description, c.display_order
        ORDER BY c.display_order, c.name`, ['ACTIVE']),
    ]);
    const categoryCounts = Object.fromEntries(categoryRows.map((row) => [row.slug, Number(row.listingCount)]));
    const categories = categoryRows.map((row) => ({ name: row.name, slug: row.slug, description: row.description }));
    return {
      items: data.map((item) => ({
        id: String(item.id), slug: item.slug, title: item.title, price: item.price == null ? null : Number(item.price),
        city: item.city, district: item.district, createdAt: new Date(item.createdAt).toISOString(),
        category: { name: item.categoryName, slug: item.categorySlug },
        subcategory: { name: item.subcategoryName, slug: item.subcategorySlug },
        dynamicAttributes: item.dynamicAttributes,
        images: item.image ? [typeof item.image === 'string' ? JSON.parse(item.image) : item.image] : [],
        condition: item.condition, sellerName: item.sellerName, isMember: Boolean(item.isMember), contactPhone: item.contactPhone,
        allowWhatsApp: Boolean(item.allowWhatsApp), isDemo: false,
      })),
      demoMode: false, configured: true, categoryCounts, categories,
    };
  } catch (error) {
    console.error('Homepage listing query failed; showing local preview data.', error);
    return { items: filterDemo(params), demoMode: true, configured: true, categoryCounts: demoCategoryCounts, categories: null };
  }
}

const trending = ['Toyota KDH', 'House for rent', 'iPhone 15', 'Three wheel'];
const featuredCategories: { slug: string; label: TranslationKey; icon: LucideIcon; tint: string }[] = [
  { slug: 'vehicles', label: 'category.vehicles', icon: CarFront, tint: 'bg-amber-100 text-amber-700' },
  { slug: 'property', label: 'category.property', icon: Building2, tint: 'bg-emerald-100 text-emerald-700' },
  { slug: 'electronics', label: 'category.electronics', icon: Laptop, tint: 'bg-blue-100 text-blue-700' },
  { slug: 'home-living', label: 'category.homeGarden', icon: Sofa, tint: 'bg-rose-100 text-rose-700' },
  { slug: 'fashion', label: 'category.fashion', icon: Shirt, tint: 'bg-pink-100 text-pink-700' },
  { slug: 'jobs', label: 'category.jobs', icon: BriefcaseBusiness, tint: 'bg-sky-100 text-sky-700' },
];

export default async function Home({ searchParams = {} }: { searchParams?: SearchParams }) {
  const { items, demoMode, configured, categoryCounts, categories } = await loadListings(searchParams);
  const q = first(searchParams.q) ?? '';
  const category = first(searchParams.category) ?? '';
  const district = first(searchParams.district) ?? '';
  const hasFilters = Boolean(q || category || district);

  return <>
    <section className="relative overflow-hidden border-b border-amber-100 bg-gradient-to-br from-[#FFF8DF] via-[#FFF7E4] to-[#FFF0C2]">
      <div className="pointer-events-none absolute -right-28 -top-44 h-[520px] w-[520px] rounded-full bg-[#FFE58A]/45 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-56 left-[28%] h-[420px] w-[420px] rounded-full bg-white/80 blur-3xl" />
      <div className="container-page relative grid min-h-[475px] items-start gap-10 pb-14 pt-[0.8cm] md:grid-cols-[1.15fr_.85fr] md:pb-20">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-200/80 bg-white/80 px-3.5 py-2 text-xs font-extrabold text-[#8A6500] shadow-sm"><Sparkles size={14} className="text-[#D89E00]" /> <TranslatedText id="home.marketplace" /></div>
          <h1 className="max-w-2xl text-[clamp(2.7rem,5.6vw,5.2rem)] font-black leading-[.99] tracking-[-.065em] text-[#1E232A]"><TranslatedText id="home.findNext" /></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg"><TranslatedText id="home.description" /></p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/post-ad" className="btn-primary px-5 py-3.5"> <CirclePlus size={18} /> <TranslatedText id="home.postFreeAd" /> <ArrowUpRight size={16} /></Link><Link href="#listings" className="btn-secondary px-5 py-3.5"><TranslatedText id="home.exploreListings" /> <ArrowDownRight size={16} /></Link></div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-slate-500"><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-600" /> <TranslatedText id="home.noListingFees" /></span><span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} className="text-emerald-600" /> <TranslatedText id="home.talkDirectly" /></span><span className="inline-flex items-center gap-1.5"><Zap size={15} className="text-amber-600" /> <TranslatedText id="home.quickSimple" /></span></div>
        </div>
        <HomeHeroIllustration />
      </div>
    </section>

    <section className="container-page relative z-10 -mt-8">
      <div className="grid grid-cols-2 gap-3 rounded-[28px] border border-amber-100/80 bg-white/95 p-3 shadow-[0_18px_50px_rgba(30,35,42,.08)] backdrop-blur sm:grid-cols-3 sm:p-4 lg:grid-cols-6">
        {featuredCategories.map(({ slug, label, icon: Icon, tint }) => <Link key={slug} href={`/ads?category=${slug}`} className="group flex min-h-[112px] items-center gap-3 rounded-[20px] border border-slate-100 bg-slate-50/60 p-3.5 transition duration-300 hover:-translate-y-1 hover:border-amber-200 hover:bg-white hover:shadow-lift sm:flex-col sm:items-start sm:justify-between sm:p-4">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tint} transition duration-300 group-hover:scale-105`}><Icon size={21} strokeWidth={1.8} /></span>
          <span className="flex min-w-0 flex-1 items-center justify-between gap-2 text-[13px] font-extrabold text-mart"><TranslatedText id={label} /><ArrowUpRight size={14} className="shrink-0 text-slate-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-600" /></span>
        </Link>)}
      </div>
    </section>

    <section className="container-page pt-4">
      <div className="rounded-[22px] border border-slate-200/80 bg-white p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-extrabold text-mart"><TranslatedText id="home.popularNow" /></p><span className="text-xs text-slate-400"><TranslatedText id="home.inspiration" /></span></div>
        <div className="mt-3 flex flex-wrap gap-2">{trending.map((tag) => <Link key={tag} href={`/?q=${encodeURIComponent(tag)}#listings`} className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-mart">{tag}<ArrowUpRight size={11} className="ml-1 inline" /></Link>)}</div>
      </div>
    </section>

    <section id="categories" className="container-page scroll-mt-28 pt-16 sm:pt-20">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="section-kicker"><TranslatedText id="home.browseInterest" /></p><h2 className="mt-2 text-2xl font-black tracking-[-.045em] text-mart sm:text-3xl"><TranslatedText id="home.whatLookingFor" /></h2><p className="mt-2 text-sm text-slate-500"><TranslatedText id="home.islandPossibilities" /></p></div><Link href="#listings" className="hidden items-center gap-1.5 text-sm font-extrabold text-slate-600 transition hover:text-amber-700 sm:inline-flex"><TranslatedText id="home.browseAll" /> <ArrowRight size={16} /></Link></div>
      <CategoryGrid counts={categoryCounts} categories={categories ?? undefined} />
    </section>

    <section id="listings" className="container-page scroll-mt-28 pt-16 sm:pt-20">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="section-kicker"><TranslatedText id="home.latestFinds" /></p><h2 className="mt-2 text-2xl font-black tracking-[-.045em] text-mart sm:text-3xl">{hasFilters ? <TranslatedText id="home.searchResults" /> : <TranslatedText id="home.freshCommunity" />}</h2><p className="mt-2 text-sm text-slate-500">{hasFilters ? <><TranslatedText id="home.showingMatches" />{q ? ` “${q}”` : ''}{district ? <> {<TranslatedText id="home.inDistrict" />} {district}</> : ''}.</> : <TranslatedText id="home.fastMoving" />}</p></div><div className="flex items-center gap-2"><Link href="/post-ad" className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-extrabold text-amber-800 transition hover:bg-amber-100 sm:inline-flex"><CirclePlus size={14} /> <TranslatedText id="home.listYours" /></Link><SortSelect /></div></div>
      {demoMode && <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-950"><span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand"><Sparkles size={15} /></span><span><strong className="font-extrabold"><TranslatedText id="home.previewMode" /></strong> <TranslatedText id="home.previewDescription" />{configured ? <TranslatedText id="home.databaseUnavailable" /> : '.'}</span></div>}
      {!demoMode && items.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Search size={24} /></span><h3 className="mt-4 text-lg font-extrabold text-mart"><TranslatedText id="home.noListings" /></h3><p className="mt-2 text-sm text-slate-500"><TranslatedText id="home.tryDifferentSearch" /></p><Link href="/#listings" className="btn-secondary mt-5"><TranslatedText id="home.clearSearch" /></Link></div>}
      {items.length > 0 && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} />)}</div>}
      <div className="mt-8 flex justify-center"><Link href="/post-ad" className="btn-secondary"><TranslatedText id="home.sellPrompt" /> <span className="font-black text-amber-700"><TranslatedText id="home.postForFree" /></span> <ArrowUpRight size={15} /></Link></div>
    </section>

    <section className="container-page pt-16 sm:pt-20">
      <div className="relative overflow-hidden rounded-[30px] bg-[#1E232A] px-6 py-9 text-white sm:px-10 sm:py-12 lg:px-14">
        <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full bg-brand/15 blur-3xl" />
        <div className="relative flex flex-col items-start justify-between gap-7 md:flex-row md:items-center"><div><span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[11px] font-extrabold text-brand"><Zap size={13} /> <TranslatedText id="home.nextChapter" /></span><h2 className="mt-4 max-w-2xl text-3xl font-black leading-tight tracking-[-.05em] sm:text-4xl"><TranslatedText id="home.gotSomething" /> <span className="text-brand"><TranslatedText id="home.passItOn" /></span></h2><p className="mt-3 max-w-lg text-sm leading-6 text-slate-300"><TranslatedText id="home.ctaDescription" /></p></div><Link href="/post-ad" className="btn-primary shrink-0"><TranslatedText id="home.firstAd" /> <ArrowUpRight size={17} /></Link></div>
      </div>
    </section>
  </>;
}
