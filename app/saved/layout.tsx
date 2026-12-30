import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/saved', { title: 'Saved listings', robots: { index: false, follow: false } });
export default function SavedLayout({ children }: { children: React.ReactNode }) { return children; }
