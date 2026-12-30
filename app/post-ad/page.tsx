import type { Metadata } from 'next';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { PostAdWizard } from '@/components/post-ad-wizard';
import { authOptions } from '@/lib/auth';

export const metadata: Metadata = { title: 'Post a free ad', description: 'Create a free listing on UpMart.lk.', robots: { index: false, follow: false } };
export default async function PostAdPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/signin?callbackUrl=%2Fpost-ad');
  return <PostAdWizard />;
}
