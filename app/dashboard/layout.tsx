import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/dashboard', { title: 'Dashboard', robots: { index: false, follow: false } });
export default function DashboardLayout({ children }: { children: React.ReactNode }) { return children; }
