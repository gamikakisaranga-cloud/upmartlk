import { PostAdWizard } from '@/components/post-ad-wizard';

export const dynamic = 'force-dynamic';

export default function EditListingPage({ params }: { params: { id: string } }) {
  return <PostAdWizard listingId={params.id} />;
}
