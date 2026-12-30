import { permanentRedirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function ListingAlias({ params }: { params: { slug: string } }) {
  permanentRedirect(`/listings/${encodeURIComponent(params.slug)}`);
}
