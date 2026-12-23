'use client';

import Link from 'next/link';
import { ArrowUpRight, BriefcaseBusiness, Building2, CarFront, GraduationCap, Heart, KeyRound, Laptop, PartyPopper, PawPrint, Plane, Shirt, Sofa, Sprout, Trophy, Wrench } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import type { TranslationKey } from '@/lib/i18n';

const categories = [
  { name: 'Vehicles', slug: 'vehicles', icon: CarFront, tint: 'bg-amber-50 text-amber-700', description: 'Cars, bikes, trucks & more' },
  { name: 'Rental Services', slug: 'rental-services', icon: KeyRound, tint: 'bg-yellow-50 text-yellow-700', description: 'Cars, equipment & other rentals' },
  { name: 'Property', slug: 'property', icon: Building2, tint: 'bg-emerald-50 text-emerald-700', description: 'Homes, land & rentals' },
  { name: 'Electronics', slug: 'electronics', icon: Laptop, tint: 'bg-blue-50 text-blue-700', description: 'Phones, PCs & gadgets' },
  { name: 'Home & Garden', slug: 'home-living', icon: Sofa, tint: 'bg-rose-50 text-rose-700', description: 'Furniture, appliances & garden' },
  { name: 'Fashion', slug: 'fashion', icon: Shirt, tint: 'bg-pink-50 text-pink-700', description: 'Clothing, shoes & accessories' },
  { name: 'Jobs', slug: 'jobs', icon: BriefcaseBusiness, tint: 'bg-sky-50 text-sky-700', description: 'Full-time, freelance & more' },
  { name: 'Services', slug: 'services', icon: Wrench, tint: 'bg-violet-50 text-violet-700', description: 'Professional help near you' },
  { name: 'Pets & Animals', slug: 'pets-animals', icon: PawPrint, tint: 'bg-orange-50 text-orange-700', description: 'Pets, livestock & supplies' },
  { name: 'Agriculture', slug: 'agriculture', icon: Sprout, tint: 'bg-lime-50 text-lime-800', description: 'Farm, garden & produce' },
  { name: 'Business & Industry', slug: 'business-industry', icon: Building2, tint: 'bg-cyan-50 text-cyan-700', description: 'Equipment & opportunities' },
  { name: 'Education', slug: 'education', icon: GraduationCap, tint: 'bg-indigo-50 text-indigo-700', description: 'Books, courses & tuition' },
  { name: 'Hobbies & Sports', slug: 'hobbies-sports', icon: Trophy, tint: 'bg-teal-50 text-teal-700', description: 'Sports, games & collectibles' },
  { name: 'Wedding & Events', slug: 'wedding-events', icon: PartyPopper, tint: 'bg-fuchsia-50 text-fuchsia-700', description: 'Plan your special occasion' },
  { name: 'Travel & Accommodation', slug: 'travel-accommodation', icon: Plane, tint: 'bg-sky-50 text-sky-700', description: 'Stays, tours & travel' },
  { name: 'Other', slug: 'other', icon: Heart, tint: 'bg-slate-100 text-slate-700', description: 'Free items & other ads' },
];

export type CategorySummary = { name: string; slug: string; description: string | null };

const categoryTranslationKeys: Record<string, TranslationKey> = {
  vehicles: 'category.vehicles',
  'rental-services': 'category.rentalServices',
  property: 'category.property',
  electronics: 'category.electronics',
  'home-living': 'category.homeGarden',
  fashion: 'category.fashion',
  jobs: 'category.jobs',
  services: 'category.services',
  'pets-animals': 'category.petsAnimals',
  agriculture: 'category.agriculture',
  'business-industry': 'category.businessIndustry',
  education: 'category.education',
  'hobbies-sports': 'category.hobbiesSports',
  'wedding-events': 'category.weddingEvents',
  'travel-accommodation': 'category.travelAccommodation',
  other: 'category.other',
};

const categoryDescriptionKeys: Record<string, TranslationKey> = {
  vehicles: 'categoryDesc.vehicles',
  'rental-services': 'categoryDesc.rentalServices',
  property: 'categoryDesc.property',
  electronics: 'categoryDesc.electronics',
  'home-living': 'categoryDesc.homeGarden',
  fashion: 'categoryDesc.fashion',
  jobs: 'categoryDesc.jobs',
  services: 'categoryDesc.services',
  'pets-animals': 'categoryDesc.petsAnimals',
  agriculture: 'categoryDesc.agriculture',
  'business-industry': 'categoryDesc.businessIndustry',
  education: 'categoryDesc.education',
  'hobbies-sports': 'categoryDesc.hobbiesSports',
  'wedding-events': 'categoryDesc.weddingEvents',
  'travel-accommodation': 'categoryDesc.travelAccommodation',
  other: 'categoryDesc.other',
};

export function CategoryGrid({ counts = {}, categories: managedCategories }: { counts?: Record<string, number>; categories?: CategorySummary[] }) {
  const { locale, t } = useLanguage();
  const visibleCategories = managedCategories?.map((category) => {
    const defaults = categories.find((entry) => entry.slug === category.slug);
    return {
      ...defaults,
      ...category,
      description: category.description || defaults?.description || 'Explore listings in this category',
      tint: defaults?.tint ?? 'bg-slate-100 text-slate-700',
      icon: defaults?.icon ?? Heart,
    };
  }) ?? categories;

  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 lg:gap-4">
    {visibleCategories.map((category) => {
      const Icon = category.icon;
      return <Link href={`/ads?category=${category.slug}`} key={category.slug} className="group relative rounded-[22px] border border-slate-200/80 bg-white p-4 transition duration-300 ease-apple hover:-translate-y-1 hover:border-amber-200 hover:shadow-lift sm:p-5">
        <span className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${category.tint} transition duration-300 group-hover:scale-105`}><Icon size={23} strokeWidth={1.8} /></span>
        <p className="text-[13px] font-extrabold leading-tight text-mart">{categoryTranslationKeys[category.slug] ? t(categoryTranslationKeys[category.slug]) : category.name}</p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{categoryDescriptionKeys[category.slug] ? t(categoryDescriptionKeys[category.slug]) : category.description}</p>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-[10px] font-bold text-slate-400">{counts[category.slug] !== undefined ? `${counts[category.slug].toLocaleString(locale === 'en' ? 'en-LK' : `${locale}-LK`)} ${t('category.ads')}` : t('category.exploreListings')}</span><ArrowUpRight size={14} className="text-slate-300 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-amber-600" /></div>
      </Link>;
    })}
  </div>;
}
