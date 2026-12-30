import { SearchExperience } from '@/components/search-experience';
import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return canonicalMetadata('/ads', {
    title: 'Browse Classified Ads',
    description: 'Search active classifieds across Sri Lanka on UpMart.lk.',
    robots: { index: false, follow: true },
  });
}

export const dynamic = 'force-dynamic';

export default function AdsPage() {
  return <SearchExperience />;
}
