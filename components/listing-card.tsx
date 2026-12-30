'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BadgeCheck, Heart, MapPin, Clock3, MessageCircle, Phone, ArrowUpRight } from 'lucide-react';
import type { ListingCardData } from '@/lib/demo-listings';
import { formatLandSize, formatListingCondition, formatListingPrice, getListingAttributes } from '@/lib/listing-display';
import { useLanguage } from '@/components/language-provider';
import { getCategoryNameKey, translate, type Locale } from '@/lib/i18n';

export function formatLKR(price: number | null | undefined, locale: Locale = 'en') {
  if (price == null) return translate(locale, 'listing.priceNegotiable');
  return `Rs. ${Math.round(price).toLocaleString(`${locale}-LK`)}`;
}

export function relativeTime(dateString: string, locale: Locale = 'en') {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(dateString).getTime()) / 60000));
  const formatter = new Intl.RelativeTimeFormat(`${locale}-LK`, { numeric: 'always' });
  if (minutes < 60) return formatter.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return formatter.format(-hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 7) return formatter.format(-days, 'day');
  return new Date(dateString).toLocaleDateString(`${locale}-LK`, { day: 'numeric', month: 'short' });
}

export function ListingCard({ item, index = 0, initialSaved = false, returnTo }: { item: ListingCardData; index?: number; initialSaved?: boolean; returnTo?: string }) {
  const { locale, t } = useLanguage();
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);
  const image = item.images?.[0]?.url;
  const phone = item.contactPhone?.replace(/[^\d+]/g, '') ?? '';
  const isVehicle = item.category.slug === 'vehicles';
  const attributes = getListingAttributes(item.dynamicAttributes);
  const mileage = Number(attributes.mileage_km);
  const mileageLabel = attributes.mileage_km != null && attributes.mileage_km !== '' && Number.isFinite(mileage) && mileage >= 0
    ? `${mileage.toLocaleString('en-LK')} km`
    : null;
  const conditionLabel = item.condition
    ? formatListingCondition(item.condition, item.category.slug ?? '', locale)
    : null;
  const isLand = item.category.slug === 'property' && item.subcategory?.slug === 'land';
  const landSizeLabel = isLand ? formatLandSize(attributes, locale) : null;
  const detailHref = `/listings/${item.slug}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`;
  const categoryNameKey = getCategoryNameKey(item.category.slug ?? '');

  async function toggleSaved(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault(); event.stopPropagation();
    const next = !saved;
    setSaved(next);
    if (item.isDemo || !item.id || saving) return;
    setSaving(true);
    try {
      const response = await fetch('/api/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listingId: item.id }) });
      if (!response.ok) setSaved(saved);
      else { const result = await response.json(); setSaved(Boolean(result.saved)); }
    } catch { setSaved(saved); }
    finally { setSaving(false); }
  }

  return <motion.article initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32, delay: Math.min(index * .035, .22), ease: [.16, 1, .3, 1] }} className="group overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_3px_14px_rgba(30,35,42,.025)] transition duration-300 ease-apple hover:-translate-y-1 hover:border-slate-300 hover:shadow-lift">
    <div className="relative overflow-hidden">
      <Link href={detailHref} aria-label={`${t('listing.view')} ${item.title}`} className="card-image-fallback block aspect-[4/3] overflow-hidden">
        {image ? <img src={image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition duration-500 ease-apple group-hover:scale-[1.045]" /> : <div className="flex h-full items-center justify-center text-slate-300">{t('listing.noPhoto')}</div>}
      </Link>
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <span className="rounded-full border border-white/70 bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-slate-600 shadow-sm">{categoryNameKey ? t(categoryNameKey) : item.category.name}</span>
        {item.condition && item.condition !== 'NOT_APPLICABLE' && conditionLabel && <span className="rounded-full bg-[#1E232A]/85 px-2.5 py-1 text-[10px] font-extrabold text-white shadow-sm">{conditionLabel}</span>}
      </div>
      {item.isMember && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50/95 px-2.5 py-1.5 text-[10px] font-extrabold text-amber-900 shadow-sm backdrop-blur"><BadgeCheck size={12} />{t('listing.memberSeller')}</span>}
      <button onClick={toggleSaved} aria-label={saved ? t('listing.removeSaved') : t('listing.save')} className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition active:scale-90 ${saved ? 'border-rose-100 bg-rose-50 text-rose-500' : 'border-white/80 bg-white/90 text-slate-500 hover:text-rose-500'}`}>
        <Heart size={17} fill={saved ? 'currentColor' : 'none'} strokeWidth={2} />
      </button>
    </div>
    <div className="p-4 sm:p-4.5">
      <p className="price-text text-[18px] font-black text-mart">{item.price == null
        ? <span className="inline-flex max-w-full whitespace-normal rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-extrabold leading-snug text-amber-900">{formatListingPrice(item.price, isLand, attributes, locale)}</span>
        : formatListingPrice(item.price, isLand, attributes, locale)}</p>
      <Link href={detailHref} className="mt-1.5 line-clamp-2 min-h-[40px] text-[14px] font-bold leading-5 text-slate-700 transition hover:text-amber-700">{item.title}</Link>
      {isVehicle && (item.subcategory?.name || mileageLabel) && <p className="mt-2 truncate text-[11px] font-semibold text-slate-500">{[item.subcategory?.name, mileageLabel].filter(Boolean).join(' · ')}</p>}
      {landSizeLabel && <p className="mt-2 truncate text-[11px] font-semibold text-slate-500">{landSizeLabel}</p>}
      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="flex min-w-0 items-center gap-1 truncate"><MapPin size={13} className="shrink-0 text-slate-400" />{item.city}{item.district && item.district !== item.city ? ` · ${item.district}` : ''}</span>
        <span className="flex shrink-0 items-center gap-1"><Clock3 size={12} />{relativeTime(item.createdAt)}</span>
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
        {phone ? <a href={`tel:${phone}`} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"><Phone size={13} /> {t('listing.call')}</a> : <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-100 py-2.5 text-[11px] font-bold text-slate-300"><Phone size={13} /> {t('listing.call')}</span>}
        {phone && item.allowWhatsApp !== false ? <a href={`https://wa.me/${phone.replace(/^0/, '94')}`} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ECF9F0] py-2.5 text-[11px] font-extrabold text-[#188347] transition hover:bg-[#DDF4E5]"><MessageCircle size={13} /> {t('listing.whatsapp')}</a> : <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-[11px] font-extrabold text-slate-500">{t('listing.contactOnPage')}</span>}
      </div>
      <Link href={detailHref} className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-slate-500 transition hover:text-amber-700">{t('listing.quickView')} <ArrowUpRight size={13} /></Link>
    </div>
  </motion.article>;
}
