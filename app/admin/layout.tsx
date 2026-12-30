import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/admin', { title: 'Admin', robots: { index: false, follow: false } });
export default function AdminLayout({ children }: { children: React.ReactNode }) { return children; }
