'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight, BadgeCheck, Check, ChevronLeft, ChevronRight, Heart, MapPin, MessageCircle, MessageSquare, Phone, ShieldCheck, Clock3, Share2, Tag, LoaderCircle, Store } from 'lucide-react';
import { relativeTime } from '@/components/listing-card';
import { formatLandSize, formatListingCondition, formatListingPrice } from '@/lib/listing-display';
import { useLanguage } from '@/components/language-provider';
import { getCategoryNameKey } from '@/lib/i18n';
import { recordDeviceView } from '@/lib/device-view';

export type ListingDetailData = {
  id: string;
  slug: string;
  title: string;
  description: string;
  status?: 'ACTIVE' | 'PENDING' | 'SOLD';
  price: number | null;
  condition: string;
  city: string;
  district: string;
  province: string;
  createdAt: string;
  category: { name: string; slug?: string };
  subcategory?: { name: string; slug?: string } | null;
  images: { url: string; altText?: string | null }[];
  sellerName: string;
  sellerMember?: boolean;
  sellerShop?: { slug: string; name: string; logoUrl?: string | null } | null;
  sellerId?: string;
  sellerVerified: boolean;
  contactPhone?: string | null;
  allowWhatsApp: boolean;
  viewsCount: number;
  attributes: Record<string, unknown>;
  returnTo?: string;
  isDemo?: boolean;
};

function displayAttribute(value: unknown, yesLabel: string, noLabel: string) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? yesLabel : noLabel;
  return String(value);
}

export function ListingDetailClient({ item }: { item: ListingDetailData }) {
  const { data: session, status: sessionStatus } = useSession();
  const { locale, t } = useLanguage();
  const router = useRouter();
  const [activeImage, setActiveImage] = useState(0);
  const [showPhone, setShowPhone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [startingChat, setStartingChat] = useState(false);
  const [viewsCount, setViewsCount] = useState(item.viewsCount);
  const trackedListing = useRef<string | null>(null);
  const photos = item.images.length ? item.images : [{ url: 'https://images.unsplash.com/photo-1560393464-5c69a73c5770?auto=format&fit=crop&w=1200&q=80', altText: item.title }];
  const phone = item.contactPhone?.replace(/[^\d+]/g, '') ?? '';
  const categoryNameKey = getCategoryNameKey(item.category.slug ?? '');
  const isSeller = Boolean(session?.user.id && item.sellerId && session.user.id === item.sellerId);
  const isLand = item.category.slug === 'property' && item.subcategory?.slug === 'land';
  const landSizeLabel = isLand ? formatLandSize(item.attributes, locale) : null;
  const attributes = Object.entries(item.attributes ?? {}).filter(([key, value]) => (
    value !== '' && value != null && !(isLand && (key === 'land_size' || key === 'land_size_unit'))
  ));

  useEffect(() => {
    setViewsCount(item.viewsCount);
    if (item.isDemo || item.status !== 'ACTIVE' || trackedListing.current === item.slug) return;
    trackedListing.current = item.slug;

    void recordDeviceView(`/api/listings/${encodeURIComponent(item.slug)}/view`)
      .then(setViewsCount)
      .catch((error: unknown) => console.error('Could not record listing view.', error));
  }, [item.isDemo, item.slug, item.status, item.viewsCount]);

  async function toggleSaved() {
    setSaved((current) => !current);
    if (item.isDemo) { setNotice('Preview action only — connect MySQL to save real listings.'); return; }
    try {
      const response = await fetch('/api/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listingId: item.id }) });
      if (!response.ok) { setSaved((current) => !current); setNotice(response.status === 401 ? 'Sign in to save listings.' : 'Could not update saved listings.'); }
      else { const result = await response.json(); setSaved(Boolean(result.saved)); setNotice(result.saved ? 'Saved to your listings.' : 'Removed from saved listings.'); }
    } catch { setSaved((current) => !current); setNotice('Could not update saved listings.'); }
  }

  async function shareListing() {
    const url = window.location.href;
    try { await navigator.clipboard.writeText(url); setNotice('Listing link copied.'); }
    catch { setNotice(url); }
  }

  async function messageSeller() {
    if (!session?.user) {
      router.push(`/signin?callbackUrl=${encodeURIComponent(`/listings/${item.slug}`)}`);
      return;
    }
    if (isSeller || startingChat) return;
    setStartingChat(true);
    setNotice('');
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: item.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to start a conversation.');
      router.push(`/messages/${result.conversationId}`);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'Unable to start a conversation.');
    } finally {
      setStartingChat(false);
    }
  }

  return <div className="container-page py-8 sm:py-10">
    <Link href={item.returnTo ?? '/ads'} className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-mart"><ArrowLeft size={16} /> {t('detail.backToListings')}</Link>
    {item.isDemo && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">{t('detail.samplePreview')}</div>}
    {item.status && item.status !== 'ACTIVE' && <div role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">{item.status === 'SOLD' ? 'This listing is marked as sold.' : 'This listing is hidden and is not visible to the public.'} Only you and marketplace administrators can view it.</div>}
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,.75fr)]">
      <div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[28px] border border-slate-200 bg-white p-2 shadow-soft">
          <div className="relative overflow-hidden rounded-[21px] bg-slate-100">
            <img src={photos[activeImage]?.url} alt={photos[activeImage]?.altText ?? item.title} className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]" />
            <span className="absolute bottom-4 left-4 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-extrabold text-slate-700 backdrop-blur">{activeImage + 1} / {photos.length}</span>
            {photos.length > 1 && <><button onClick={() => setActiveImage((current) => (current - 1 + photos.length) % photos.length)} aria-label="Previous image" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow"><ChevronLeft size={19} /></button><button onClick={() => setActiveImage((current) => (current + 1) % photos.length)} aria-label="Next image" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow"><ChevronRight size={19} /></button></>}
          </div>
          {photos.length > 1 && <div className="mt-2 flex gap-2 overflow-x-auto p-1">{photos.map((photo, i) => <button key={`${photo.url}-${i}`} onClick={() => setActiveImage(i)} className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${activeImage === i ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'}`}><img src={photo.url} alt={photo.altText ?? `${item.title} photo ${i + 1}`} className="h-full w-full object-cover" /></button>)}</div>}
        </motion.div>
        <div className="mt-6 rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_4px_20px_rgba(30,35,42,.025)] sm:p-7">
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800">{categoryNameKey ? t(categoryNameKey) : item.category.name}</span>{item.subcategory?.name && <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">{item.subcategory.name}</span>}{landSizeLabel && <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800">{landSizeLabel}</span>}<span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">{formatListingCondition(item.condition, item.category.slug ?? '', locale)}</span></div>
          <h1 className="mt-4 text-2xl font-black leading-tight tracking-[-.045em] text-mart sm:text-3xl">{item.title}</h1>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><MapPin size={14} />{item.city}, {item.district}</span><span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{relativeTime(item.createdAt, locale)}</span><span className="inline-flex items-center gap-1.5"><Tag size={14} />{viewsCount.toLocaleString(`${locale}-LK`)} views</span></div>
          <div className="my-6 h-px bg-slate-100" />
          <h2 className="text-sm font-extrabold text-mart">{t('detail.description')}</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{item.description}</p>
          {attributes.length > 0 && <><div className="my-6 h-px bg-slate-100" /><h2 className="text-sm font-extrabold text-mart">{t('detail.specifications')}</h2><dl className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2">{attributes.map(([key, value]) => <div key={key} className="flex items-start justify-between gap-3 border-b border-slate-100 py-3"><dt className="text-xs font-semibold capitalize text-slate-500">{key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ')}</dt><dd className="text-right text-xs font-extrabold text-slate-700">{displayAttribute(value, t('detail.yes'), t('detail.no'))}</dd></div>)}</dl></>}
          <div className="mt-6 rounded-2xl bg-slate-50 p-4"><div className="flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-emerald-600" /><div><p className="text-xs font-extrabold text-slate-700">{t('detail.staySafe')}</p><p className="mt-1 text-xs leading-5 text-slate-500">{t('detail.safetyDescription')}</p></div></div></div>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28">
        <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[.12em] text-slate-400">{t('detail.askingPrice')}</p><p className="price-text mt-2 text-3xl font-black text-mart">{item.price == null
            ? <span className="inline-flex max-w-full whitespace-normal rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-extrabold leading-snug text-amber-900">{formatListingPrice(item.price, isLand, item.attributes, locale)}</span>
            : formatListingPrice(item.price, isLand, item.attributes, locale)}</p>
          {item.status !== 'ACTIVE' && !item.isDemo
            ? <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-600">{t('detail.contactUnavailable')}</p>
            : <><div className="mt-5">
              {item.isDemo
                ? <p className="rounded-xl bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">{t('detail.messagingLive')}</p>
                : isSeller
                  ? <Link href="/messages" className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-extrabold text-mart"><MessageSquare size={16} /> {t('detail.openMessages')}</Link>
                  : <button onClick={() => void messageSeller()} disabled={startingChat || sessionStatus === 'loading'} className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-extrabold text-mart transition hover:bg-amber-100 disabled:opacity-60">{startingChat ? <LoaderCircle size={16} className="animate-spin" /> : <MessageSquare size={16} />}{session?.user ? t('detail.messageSeller') : t('detail.signInMessage')}</button>}
            </div><div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => { setShowPhone(true); setNotice(''); }} className="btn-primary"><Phone size={16} /> {showPhone ? t('detail.phoneShown') : t('detail.callSeller')}</button><button onClick={toggleSaved} className="btn-secondary"><Heart size={16} fill={saved ? 'currentColor' : 'none'} className={saved ? 'text-rose-500' : ''} /> {saved ? t('detail.saved') : t('detail.save')}</button></div>
          {showPhone && <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 text-center">{phone ? <a href={`tel:${phone}`} className="text-sm font-black text-emerald-800">{item.contactPhone}</a> : <p className="text-xs text-emerald-800">{t('detail.noPhone')}</p>}</div>}
          {phone && item.allowWhatsApp && <a href={`https://wa.me/${phone.replace(/^0/, '94')}`} target="_blank" rel="noreferrer" className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#D3EEDC] bg-[#ECF9F0] px-4 py-3 text-sm font-extrabold text-[#188347] transition hover:bg-[#DDF4E5]"><MessageCircle size={17} /> {t('detail.chatWhatsapp')} <ArrowUpRight size={14} /></a>}</>}
          <button onClick={shareListing} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50"><Share2 size={15} /> {t('detail.share')}</button>
          {notice && <p role="status" className="mt-3 break-words text-xs text-slate-500">{notice}</p>}
        </div>
        <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_3px_15px_rgba(30,35,42,.025)] sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[.12em] text-slate-400">{t('detail.seller')}</p><div className="mt-4 flex items-center gap-3">{item.sellerShop?.logoUrl ? <img src={item.sellerShop.logoUrl} alt={`${item.sellerShop.name} logo`} className="h-12 w-12 rounded-2xl border border-slate-200 bg-white object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-lg font-black text-amber-800">{item.sellerName.slice(0, 1).toUpperCase()}</span>}<div className="min-w-0"><p className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-mart">{item.sellerName}{item.sellerVerified && <BadgeCheck size={15} className="text-blue-600" />}</p><p className="mt-1 text-xs text-slate-500">{item.sellerVerified ? t('detail.verifiedAccount') : t('detail.member')}</p>{item.sellerMember && <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-extrabold text-amber-900"><BadgeCheck size={12} />{t('listing.memberSeller')}</span>}</div></div><div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-600"><Check size={15} className="text-emerald-600" /> {t('detail.connectDirectly')}</div>
          {item.sellerShop && <Link href={`/shops/${item.sellerShop.slug}`} prefetch={false} className="btn-secondary mt-4 w-full justify-center text-xs"><Store size={15} /> Visit {item.sellerShop.name}</Link>}
          <p className="mt-4 text-xs leading-5 text-slate-500">{t('detail.sellerSafety')}</p>
        </div>
      </aside>
    </div>
  </div>;
}
