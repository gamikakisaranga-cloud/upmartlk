import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/messages', { title: 'Messages', robots: { index: false, follow: false } });
export default function MessagesLayout({ children }: { children: React.ReactNode }) { return children; }
