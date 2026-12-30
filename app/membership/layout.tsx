import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/membership', { title: 'Membership', robots: { index: false, follow: false } });
export default function MembershipLayout({ children }: { children: React.ReactNode }) { return children; }
