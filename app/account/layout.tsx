import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/account', { title: 'Account', robots: { index: false, follow: false } });
export default function AccountLayout({ children }: { children: React.ReactNode }) { return children; }
