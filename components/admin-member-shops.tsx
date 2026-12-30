'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Check, LoaderCircle, RefreshCw, X } from 'lucide-react';
import { SHOP_DAYS, type ShopHours } from '@/lib/member-shop';

type ShopReview = {
  id: string;
  userId: string;
  name: string;
  description: string;
  location: string;
  contactPhone: string;
  whatsappNumber: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  openingHours: ShopHours;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
};

export function AdminMemberShops() {
  const [shops, setShops] = useState<ShopReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function loadShops(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/shops', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load shops awaiting review.');
      setShops(result.shops);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load shops awaiting review.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadShops();
  }, []);

  async function reviewShop(shop: ShopReview, status: 'PUBLISHED' | 'REJECTED') {
    setBusyId(shop.id);
    setError('');
    try {
      const response = await fetch('/api/admin/shops', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopId: shop.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to review this shop.');
      setShops((current) => current.filter((entry) => entry.id !== shop.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to review this shop.');
    } finally {
      setBusyId('');
    }
  }

  return <section className="mt-5">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div><h2 className="text-xl font-black text-mart">Member shops</h2><p className="mt-1 text-sm text-slate-500">{shops.length} shop{shops.length === 1 ? '' : 's'} awaiting review.</p></div>
      <button onClick={() => void loadShops(true)} disabled={refreshing} aria-label="Refresh shops awaiting review" className="btn-secondary px-3">{refreshing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}</button>
    </div>
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading shops…</div>
      : shops.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No shops are waiting for review.</p>
        : <div className="space-y-4">{shops.map((shop) => <article key={shop.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_3px_14px_rgba(30,35,42,.025)]">
          {shop.coverUrl && <img src={shop.coverUrl} alt="" className="h-36 w-full object-cover" />}
          <div className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                {shop.logoUrl ? <img src={shop.logoUrl} alt="" className="h-14 w-14 rounded-xl border border-slate-100 object-cover" /> : <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><BadgeCheck size={23} /></span>}
                <div className="min-w-0"><h3 className="truncate text-lg font-black text-mart">{shop.name}</h3><p className="mt-1 truncate text-xs text-slate-500">{shop.ownerName} · {shop.ownerEmail}</p><p className="mt-1 text-xs text-slate-500">{shop.location} · Submitted {new Date(shop.createdAt).toLocaleString()}</p></div>
              </div>
              <div className="flex items-center gap-2">
                <button disabled={busyId === shop.id} onClick={() => void reviewShop(shop, 'PUBLISHED')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50">{busyId === shop.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} Approve & publish</button>
                <button disabled={busyId === shop.id} onClick={() => void reviewShop(shop, 'REJECTED')} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-extrabold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><X size={15} /> Reject</button>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">{shop.description}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500"><span>Phone: {shop.contactPhone}</span>{shop.whatsappNumber && <span>WhatsApp: {shop.whatsappNumber}</span>}</div>
            <details className="mt-4 text-xs text-slate-600"><summary className="cursor-pointer font-bold text-slate-700">Review opening hours</summary><div className="mt-2 grid gap-1 sm:grid-cols-2">{SHOP_DAYS.map(({ key, label }) => { const hours = shop.openingHours[key]; return <p key={key}>{label}: {hours.closed ? 'Closed' : `${hours.open}–${hours.close}`}</p>; })}</div></details>
          </div>
        </article>)}</div>}
  </section>;
}
