'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ArrowUpRight, LoaderCircle, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { formatLKR, relativeTime } from '@/components/listing-card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { AccountSidebar } from '@/components/account-sidebar';

type DashboardListing = {
  id: string;
  slug: string;
  title: string;
  price: number | null;
  city: string;
  district: string;
  status: 'ACTIVE' | 'PENDING' | 'SOLD';
  category: { name: string };
  images: { url: string }[];
  createdAt: string;
  seo: { score: number; suggestions: string[] };
};

export default function DashboardPage() {
  const { data: session, status: sessionStatus } = useSession();
  const [items, setItems] = useState<DashboardListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [listingToDelete, setListingToDelete] = useState<DashboardListing | null>(null);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/dashboard/listings', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load your listings.');
      setItems(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionStatus === 'authenticated') void loadListings();
    else if (sessionStatus === 'unauthenticated') setLoading(false);
  }, [sessionStatus, loadListings]);

  async function updateStatus(item: DashboardListing) {
    const nextStatus = item.status === 'SOLD' ? 'ACTIVE' : 'SOLD';
    setBusyId(item.id);
    setError('');
    try {
      const response = await fetch(`/api/dashboard/listings/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to update this listing.');
      setItems((current) => current.map((listing) => listing.id === item.id ? { ...listing, status: result.status } : listing));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update this listing.');
    } finally {
      setBusyId('');
    }
  }

  async function deleteListing(item: DashboardListing) {
    setBusyId(item.id);
    setError('');
    try {
      const response = await fetch(`/api/dashboard/listings/${item.id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to delete this listing.');
      setItems((current) => current.filter((listing) => listing.id !== item.id));
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete this listing.');
      return false;
    } finally {
      setBusyId('');
    }
  }

  if (sessionStatus === 'unauthenticated') {
    return <div className="container-page min-h-[440px] py-16">
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-soft">
        <h1 className="text-2xl font-black text-mart">Sign in to your dashboard</h1>
        <p className="mt-2 text-sm text-slate-500">Manage your ads and get back to your saved finds.</p>
        <Link href="/signin?callbackUrl=%2Fdashboard" className="btn-primary mt-6">Sign in</Link>
      </div>
    </div>;
  }

  return <div className="container-page min-h-[480px] py-10 sm:py-14"><div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"><AccountSidebar /><main className="min-w-0">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="section-kicker">Your UpMart account</p><h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">My dashboard</h1><p className="mt-2 text-sm text-slate-500">Welcome back{session?.user?.name ? `, ${session.user.name}` : ''}. Manage your marketplace activity here.</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/post-ad" className="btn-primary"><Plus size={17} /> Post a free ad</Link></div>
    </div>

    <section className="mt-9">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold text-mart">My listings</h2><p className="mt-1 text-xs text-slate-500">Edit an ad, mark a sale as complete, relist, or remove a listing.</p></div><button onClick={() => void loadListings()} disabled={loading} className="btn-secondary px-3 py-2.5" aria-label="Refresh listings"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /></button></div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      {loading && <div className="flex items-center gap-2 py-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading your listings…</div>}
      {!loading && !error && items.length === 0 && <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><h3 className="font-extrabold text-mart">No listings yet</h3><p className="mt-2 text-sm text-slate-500">Your ads will appear here after you post one.</p><Link href="/post-ad" className="btn-primary mt-5"><Plus size={16} /> Post a free ad</Link></div>}
      {!loading && items.length > 0 && <div className="space-y-3">
        {items.map((item) => <article key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_3px_14px_rgba(30,35,42,.025)] sm:flex-row sm:items-center">
          <Link href={`/listings/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-4">
            {item.images[0]?.url ? <img src={item.images[0].url} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" /> : <div className="card-image-fallback h-20 w-24 shrink-0 rounded-xl" />}
            <span className="min-w-0"><span className="block truncate font-extrabold text-mart">{item.title}</span><span className="mt-1 block text-sm font-bold text-slate-700">{formatLKR(item.price)}</span><span className="mt-1 block text-xs text-slate-500">{item.category.name} · {item.city}, {item.district} · {relativeTime(item.createdAt)}</span></span>
          </Link>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {item.seo && <span title={item.seo.suggestions.join(' ')} className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${item.seo.score >= 80 ? 'bg-emerald-50 text-emerald-700' : item.seo.score >= 55 ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-700'}`}>SEO {item.seo.score}/100</span>}
            <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${item.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : item.status === 'SOLD' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-800'}`}>{item.status}</span>
            <Link href={`/dashboard/listings/${item.id}/edit`} aria-label={`Edit ${item.title}`} className="btn-secondary px-3 py-2.5 text-xs"><Pencil size={14} /> Edit</Link>
            <button disabled={busyId === item.id} onClick={() => void updateStatus(item)} className="btn-secondary px-3 py-2.5 text-xs">{busyId === item.id ? <LoaderCircle size={14} className="animate-spin" /> : item.status === 'SOLD' ? <><RefreshCw size={14} /> Relist</> : <>Mark sold</>}</button>
            <button disabled={busyId === item.id} onClick={() => setListingToDelete(item)} aria-label={`Delete ${item.title}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"><Trash2 size={16} /></button>
            <Link href={`/listings/${item.slug}`} aria-label={`View ${item.title}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"><ArrowUpRight size={17} /></Link>
          </div>
        </article>)}
      </div>}
    </section>
    <ConfirmDialog
      open={listingToDelete !== null}
      title="Delete this ad?"
      description={listingToDelete ? `“${listingToDelete.title}” will be permanently removed. This action cannot be undone.` : ''}
      confirmLabel="Delete ad"
      busy={Boolean(listingToDelete && busyId === listingToDelete.id)}
      onCancel={() => setListingToDelete(null)}
      onConfirm={async () => {
        if (!listingToDelete) return;
        if (await deleteListing(listingToDelete)) setListingToDelete(null);
      }}
    />
  </main></div></div>;
}
