'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Heart, LoaderCircle, Search } from 'lucide-react';
import { ListingCard } from '@/components/listing-card';
import type { ListingCardData } from '@/lib/demo-listings';
import { AccountSidebar } from '@/components/account-sidebar';

type SavedResponse = { data: { listing: ListingCardData }[] };

export default function SavedPage() {
  const router = useRouter();
  const { status } = useSession();
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/signin?callbackUrl=%2Fsaved');
      return;
    }
    if (status !== 'authenticated') return;
    let alive = true;
    fetch('/api/favorites').then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error ?? 'Could not load saved listings.'); return result as SavedResponse; }).then((result) => {
      if (!alive) return;
      setItems(result.data.map(({ listing }) => ({ ...listing, price: listing.price == null ? null : Number(listing.price), createdAt: new Date(listing.createdAt).toISOString(), isDemo: false })));
    }).catch((cause: Error) => { if (alive) setError(cause.message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [status, router]);
  if (status !== 'authenticated') return <div className="container-page flex min-h-[420px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={18} /> Loading saved listings…</div>;
  return <div className="container-page min-h-[420px] py-10 sm:py-14"><div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"><AccountSidebar /><main className="min-w-0"><p className="section-kicker">Your shortlist</p><h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">Saved listings</h1><p className="mt-2 text-sm text-slate-500">Keep your favourite finds in one place.</p>
    {loading && <div className="mt-10 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={18} /> Loading saved listings…</div>}
    {!loading && error && <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">{error} <Link href="/signin" className="font-extrabold underline">Sign in</Link> to see saved listings.</div>}
    {!loading && !error && items.length === 0 && <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><Heart size={25} className="mx-auto text-slate-300" /><h2 className="mt-3 text-lg font-extrabold text-mart">Nothing saved just yet</h2><p className="mt-2 text-sm text-slate-500">Tap the heart on a listing to keep it here.</p><Link href="/#listings" className="btn-secondary mt-5">Explore listings <Search size={15} /></Link></div>}
    {!loading && !error && items.length > 0 && <div className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{items.map((item, index) => <ListingCard key={item.id} item={item} index={index} initialSaved />)}</div>}
  </main></div></div>;
}
