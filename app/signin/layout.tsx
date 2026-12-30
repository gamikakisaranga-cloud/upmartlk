import type { Metadata } from 'next';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/signin', { title: 'Sign in', robots: { index: false, follow: false } });
export default function SignInLayout({ children }: { children: React.ReactNode }) { return children; }
