'use client';

import Link from 'next/link';
import { ArrowUpRight, ShieldCheck, HeartHandshake, BadgeCheck, type LucideIcon } from 'lucide-react';
import { Brand } from '@/components/brand';
import { useLanguage } from '@/components/language-provider';
import type { TranslationKey } from '@/lib/i18n';

const categoryLinks = [
  ['category.vehicles', 'vehicles'], ['category.rentalServices', 'rental-services'], ['category.property', 'property'], ['category.electronics', 'electronics'], ['category.homeGarden', 'home-living'], ['category.fashion', 'fashion'], ['category.jobs', 'jobs'], ['category.services', 'services'], ['category.petsAnimals', 'pets-animals'], ['category.agriculture', 'agriculture'], ['category.businessIndustry', 'business-industry'], ['category.education', 'education'], ['category.hobbiesSports', 'hobbies-sports'], ['category.weddingEvents', 'wedding-events'], ['category.travelAccommodation', 'travel-accommodation'], ['category.other', 'other'],
];
const categoryTranslationKeys: Record<string, TranslationKey> = Object.fromEntries(
  categoryLinks.map(([key, slug]) => [slug, key as TranslationKey]),
);
const districts: { name: string; key: TranslationKey }[] = [
  { name: 'Colombo', key: 'district.colombo' },
  { name: 'Gampaha', key: 'district.gampaha' },
  { name: 'Kandy', key: 'district.kandy' },
  { name: 'Galle', key: 'district.galle' },
  { name: 'Kurunegala', key: 'district.kurunegala' },
  { name: 'Polonnaruwa', key: 'district.polonnaruwa' },
];
const safetyTips: { icon: LucideIcon; title: TranslationKey; description: TranslationKey }[] = [
  { icon: ShieldCheck, title: 'footer.publicPlace', description: 'footer.publicPlaceDescription' },
  { icon: HeartHandshake, title: 'footer.inspect', description: 'footer.inspectDescription' },
  { icon: BadgeCheck, title: 'footer.neverShare', description: 'footer.neverShareDescription' },
];

export function Footer() {
  const { t } = useLanguage();
  return <footer className="mt-20 bg-[#0E1116] text-white">
    <div className="container-page py-12 sm:py-16">
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Brand footer />
          <p className="mt-5 max-w-xs text-sm leading-6 text-slate-400">{t('footer.tagline')}</p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] font-bold text-slate-300"><span className="h-2 w-2 rounded-full bg-emerald-400" /> {t('footer.alwaysFree')}</div>
        </div>
        <div><h3 className="text-sm font-extrabold">{t('footer.exploreCategories')}</h3><div className="mt-4 grid gap-3">{categoryLinks.map(([, slug]) => <Link key={slug} href={`/ads?category=${slug}`} className="w-fit text-sm text-slate-400 transition hover:text-brand">{t(categoryTranslationKeys[slug])}</Link>)}</div></div>
        <div><h3 className="text-sm font-extrabold">{t('footer.popularDistricts')}</h3><div className="mt-4 grid gap-3">{districts.map((district) => <Link key={district.name} href={`/ads?district=${encodeURIComponent(district.name)}`} className="w-fit text-sm text-slate-400 transition hover:text-brand">{t(district.key)}</Link>)}</div></div>
        <div><h3 className="text-sm font-extrabold">{t('footer.staySafe')}</h3><div className="mt-4 grid gap-4">{safetyTips.map(({ icon: Icon, title, description }) => <div key={title} className="flex gap-3"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-brand"><Icon size={16} /></span><div><p className="text-xs font-bold text-slate-200">{t(title)}</p><p className="mt-1 text-[11px] leading-4 text-slate-500">{t(description)}</p></div></div>)}</div></div>
      </div>
      <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><p>© {new Date().getFullYear()} UpMart.lk. {t('footer.madeForSriLanka')}</p><div className="flex flex-wrap gap-5"><Link href="/safety" className="hover:text-white">{t('footer.safetyGuide')}</Link><Link href="/terms" className="hover:text-white">{t('footer.terms')}</Link><Link href="/privacy" className="hover:text-white">{t('footer.privacy')}</Link><span className="inline-flex items-center gap-1">MIT licensed <ArrowUpRight size={12} /></span></div></div>
    </div>
  </footer>;
}
