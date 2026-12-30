'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { LoaderCircle, RefreshCw, ShieldAlert, Trash2, Users, Megaphone, LayoutDashboard, FileText, BadgeCheck, Store, Search } from 'lucide-react';
import { formatLKR, relativeTime } from '@/components/listing-card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { AdminContentManager } from '@/components/admin-content-manager';
import { AdminMembershipRequests } from '@/components/admin-membership-requests';
import { AdminMemberShops } from '@/components/admin-member-shops';
import { AdminSeoPerformance } from '@/components/admin-seo-performance';
import { AdminSeoArticles } from '@/components/admin-seo-articles';

type AdminListing = {
  id: string;
  slug: string;
  title: string;
  price: number | null;
  status: 'ACTIVE' | 'PENDING' | 'SOLD';
  city: string;
  district: string;
  condition: string;
  createdAt: string;
  category: { name: string };
  sellerName: string;
  sellerEmail: string;
  images: { url: string }[];
};

type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string | null;
  role: 'USER' | 'ADMIN';
  isActive: boolean;
  imageModerationStrikes: number;
  createdAt: string;
};

type AdminData = {
  listings: AdminListing[];
  users: AdminUser[];
  stats: { users: number; activeListings: number; pendingListings: number; soldListings: number };
  seo: {
    indexableListings: number;
    missingDescriptions: number;
    missingImages: number;
    missingAltText: number;
    missingLocation: number;
    activeCategories: number;
    activeRedirects: number;
    publishedArticles: number;
  };
};

type ConfirmationAction =
  | { type: 'delete-listing'; listing: AdminListing }
  | { type: 'update-user'; user: AdminUser; change: { isActive?: boolean; role?: 'USER' | 'ADMIN' } };

export default function AdminPage() {
  const { data: session, status: sessionStatus } = useSession();
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<'listings' | 'users' | 'content' | 'membership' | 'shops' | 'seo'>('listings');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationAction | null>(null);
  const [confirming, setConfirming] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load administrator data.');
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load administrator data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionStatus === 'authenticated' && session.user.role === 'ADMIN') void loadData();
    else if (sessionStatus !== 'loading') setLoading(false);
  }, [sessionStatus, session, loadData]);

  async function changeListingStatus(item: AdminListing, status: AdminListing['status']) {
    setBusyKey(`listing-${item.id}`);
    setError('');
    try {
      const response = await fetch('/api/admin', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'listing', id: item.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not update this listing.');
      setData((current) => current ? { ...current, listings: current.listings.map((listing) => listing.id === item.id ? { ...listing, status } : listing) } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this listing.');
    } finally {
      setBusyKey('');
    }
  }

  async function deleteListing(item: AdminListing) {
    setBusyKey(`listing-${item.id}`);
    setError('');
    try {
      const response = await fetch(`/api/admin?listingId=${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not remove this listing.');
      setData((current) => current ? { ...current, listings: current.listings.filter((listing) => listing.id !== item.id) } : current);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove this listing.');
      return false;
    } finally {
      setBusyKey('');
    }
  }

  async function updateUser(user: AdminUser, change: { isActive?: boolean; role?: 'USER' | 'ADMIN' }) {
    setBusyKey(`user-${user.id}`);
    setError('');
    try {
      const response = await fetch('/api/admin', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'user', id: user.id, ...change }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not update this user.');
      setData((current) => current ? {
        ...current,
        users: current.users.map((entry) => entry.id === user.id
          ? { ...entry, ...change, ...(change.isActive ? { imageModerationStrikes: 0 } : {}) }
          : entry),
      } : current);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this user.');
      return false;
    } finally {
      setBusyKey('');
    }
  }

  async function confirmAction() {
    if (!confirmation) return;
    setConfirming(true);
    try {
      const succeeded = confirmation.type === 'delete-listing'
        ? await deleteListing(confirmation.listing)
        : await updateUser(confirmation.user, confirmation.change);
      if (succeeded) setConfirmation(null);
    } finally {
      setConfirming(false);
    }
  }

  const confirmationDetails = confirmation?.type === 'delete-listing'
    ? {
        title: 'Remove this listing?',
        description: `“${confirmation.listing.title}” will be permanently removed, including its saved-listing references and photos.`,
        confirmLabel: 'Remove listing',
        confirmVariant: 'danger' as const,
      }
    : confirmation?.type === 'update-user'
      ? confirmation.change.role !== undefined
        ? {
            title: confirmation.change.role === 'ADMIN' ? 'Grant administrator access?' : 'Remove administrator access?',
            description: `${confirmation.user.fullName} will ${confirmation.change.role === 'ADMIN' ? 'be able to manage listings and user accounts' : 'lose access to administrator tools'}.`,
            confirmLabel: confirmation.change.role === 'ADMIN' ? 'Grant access' : 'Remove access',
            confirmVariant: 'primary' as const,
          }
        : {
            title: confirmation.change.isActive ? 'Enable this account?' : 'Disable this account?',
            description: `${confirmation.user.fullName} will ${confirmation.change.isActive ? 'be able to sign in and use their account again. Enabling the account also resets its adult-image violation count' : 'no longer be able to sign in'}.`,
            confirmLabel: confirmation.change.isActive ? 'Enable account' : 'Disable account',
            confirmVariant: confirmation.change.isActive ? 'primary' as const : 'danger' as const,
          }
      : null;

  if (sessionStatus === 'loading' || (sessionStatus === 'authenticated' && loading)) {
    return <div className="container-page flex min-h-[420px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading administrator panel…</div>;
  }
  if (sessionStatus !== 'authenticated' || session.user.role !== 'ADMIN') {
    return <div className="container-page min-h-[440px] py-16"><div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-soft"><ShieldAlert size={28} className="mx-auto text-amber-600" /><h1 className="mt-3 text-2xl font-black text-mart">Administrator access only</h1><p className="mt-2 text-sm text-slate-500">Sign in with an active administrator account to manage UpMart.</p><Link href="/signin?callbackUrl=%2Fadmin" className="btn-primary mt-6">Sign in</Link></div></div>;
  }

  return <div className="container-page min-h-[500px] py-10 sm:py-14">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-kicker">Marketplace operations</p><h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">Admin panel</h1><p className="mt-2 text-sm text-slate-500">Moderate listings and manage member access.</p></div><div className="flex gap-2"><Link href="/dashboard" className="btn-secondary"><LayoutDashboard size={16} /> My dashboard</Link><button onClick={() => void loadData()} disabled={loading} className="btn-secondary px-3" aria-label="Refresh admin data"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button></div></div>
    {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {data && <>
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Members', data.stats.users], ['Active ads', data.stats.activeListings], ['Pending ads', data.stats.pendingListings], ['Sold ads', data.stats.soldListings]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black text-mart">{value}</p></div>)}</div>
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-200"><button onClick={() => setTab('listings')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'listings' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><Megaphone size={16} /> Listings ({data.listings.length})</button><button onClick={() => setTab('users')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'users' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><Users size={16} /> Users ({data.users.length})</button><button onClick={() => setTab('content')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'content' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><FileText size={16} /> Content</button><button onClick={() => setTab('membership')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'membership' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><BadgeCheck size={16} /> Membership</button><button onClick={() => setTab('shops')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'shops' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><Store size={16} /> Shops</button><button onClick={() => setTab('seo')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'seo' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><Search size={16} /> SEO</button></div>
      {tab === 'listings' && <div className="mt-4 space-y-3">{data.listings.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No listings to manage.</p>}{data.listings.map((item) => <article key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <Link href={`/listings/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-4">{item.images[0]?.url ? <img src={item.images[0].url} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" /> : <div className="card-image-fallback h-20 w-24 shrink-0 rounded-xl" />}<span className="min-w-0"><span className="block truncate font-extrabold text-mart">{item.title}</span><span className="mt-1 block text-xs text-slate-600">{formatLKR(item.price)} · {item.category.name} · {item.city}, {item.district}</span><span className="mt-1 block truncate text-xs text-slate-500">Seller: {item.sellerName} ({item.sellerEmail}) · {relativeTime(item.createdAt)}</span></span></Link>
        <div className="flex shrink-0 items-center gap-2"><select aria-label={`Moderate ${item.title}`} disabled={busyKey === `listing-${item.id}`} value={item.status} onChange={(event) => void changeListingStatus(item, event.target.value as AdminListing['status'])} className="input-base min-h-10 w-auto py-2 text-xs font-bold"><option value="ACTIVE">Active</option><option value="PENDING">Hidden / pending</option><option value="SOLD">Sold</option></select><button disabled={busyKey === `listing-${item.id}`} onClick={() => setConfirmation({ type: 'delete-listing', listing: item })} aria-label={`Remove ${item.title}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 text-rose-600 hover:bg-rose-50 disabled:opacity-50">{busyKey === `listing-${item.id}` ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}</button></div>
      </article>)}</div>}
      {tab === 'users' && <div className="mt-4 space-y-3">{data.users.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No user accounts yet.</p>}{data.users.map((user) => { const self = user.id === session.user.id; return <article key={user.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate font-extrabold text-mart">{user.fullName} {self && <span className="text-xs font-semibold text-slate-400">(you)</span>}</p><p className="mt-1 truncate text-sm text-slate-600">{user.email}{user.phoneNumber ? ` · ${user.phoneNumber}` : ''}</p><p className="mt-1 text-xs text-slate-500">Joined {new Date(user.createdAt).toLocaleDateString()}</p><p className={`mt-1 text-xs ${user.imageModerationStrikes ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>Adult-image violations: {user.imageModerationStrikes} / 4{!user.isActive && user.imageModerationStrikes >= 4 ? ' · blocked' : ''}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${user.role === 'ADMIN' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{user.role}</span><button disabled={self || busyKey === `user-${user.id}`} onClick={() => setConfirmation({ type: 'update-user', user, change: { role: user.role === 'ADMIN' ? 'USER' : 'ADMIN' } })} className="btn-secondary px-3 py-2.5 text-xs disabled:opacity-50">{user.role === 'ADMIN' ? 'Remove admin' : 'Make admin'}</button><button disabled={self || busyKey === `user-${user.id}`} onClick={() => setConfirmation({ type: 'update-user', user, change: { isActive: !user.isActive } })} className={`rounded-xl px-3 py-2.5 text-xs font-extrabold disabled:opacity-50 ${user.isActive ? 'border border-rose-100 text-rose-700 hover:bg-rose-50' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'}`}>{user.isActive ? 'Disable' : 'Enable'}</button></div></article>; })}</div>}
      {tab === 'content' && <AdminContentManager />}
      {tab === 'membership' && <AdminMembershipRequests />}
      {tab === 'shops' && <AdminMemberShops />}
      {tab === 'seo' && <div className="mt-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[['Indexable ads', data.seo.indexableListings], ['Short descriptions', data.seo.missingDescriptions], ['Missing images', data.seo.missingImages], ['Missing ALT text', data.seo.missingAltText], ['Missing location', data.seo.missingLocation], ['Active categories', data.seo.activeCategories], ['Active redirects', data.seo.activeRedirects], ['Published articles', data.seo.publishedArticles]].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black text-mart">{value}</p></div>)}
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-mart">Indexing controls</h2><p className="mt-2 text-sm leading-6 text-slate-600">Account, admin, messaging, dashboard, sign-in and search-result pages return noindex metadata. Robots.txt blocks API routes while leaving HTML available for crawlers to read noindex directives. Thin category/location combinations are noindexed or return 404.</p><Link href="/sitemap.xml" target="_blank" className="btn-secondary mt-4 inline-flex">Open sitemap index</Link></section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-mart">SEO data tables</h2><p className="mt-2 text-sm leading-6 text-slate-600">Redirects, SEO settings and article records are stored in the technical SEO migration and can be extended through the existing admin APIs.</p></section>
        </div>
        <AdminSeoPerformance />
        <AdminSeoArticles />
      </div>}
    </>}
    <ConfirmDialog
      open={confirmation !== null && confirmationDetails !== null}
      title={confirmationDetails?.title ?? ''}
      description={confirmationDetails?.description ?? ''}
      confirmLabel={confirmationDetails?.confirmLabel}
      confirmVariant={confirmationDetails?.confirmVariant}
      busy={confirming}
      onCancel={() => setConfirmation(null)}
      onConfirm={confirmAction}
    />
  </div>;
}
