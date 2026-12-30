'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Eye, LoaderCircle, Store, Upload } from 'lucide-react';
import { DEFAULT_SHOP_HOURS, SHOP_DAYS, type ShopHours } from '@/lib/member-shop';

type ShopForm = {
  name: string;
  description: string;
  location: string;
  contactPhone: string;
  whatsappNumber: string;
  openingHours: ShopHours;
};

type ManagedShop = ShopForm & {
  id: string;
  slug: string;
  logoUrl: string | null;
  coverUrl: string | null;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED';
  viewsCount: number;
  rejectionReason: string | null;
};

const emptyForm: ShopForm = {
  name: '',
  description: '',
  location: '',
  contactPhone: '',
  whatsappNumber: '',
  openingHours: DEFAULT_SHOP_HOURS,
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function MemberShopManager() {
  const formRef = useRef<HTMLFormElement>(null);
  const [shop, setShop] = useState<ManagedShop | null>(null);
  const [form, setForm] = useState<ShopForm>(emptyForm);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const logoPreview = useMemo(() => logoFile ? URL.createObjectURL(logoFile) : '', [logoFile]);
  const coverPreview = useMemo(() => coverFile ? URL.createObjectURL(coverFile) : '', [coverFile]);

  useEffect(() => () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
  }, [logoPreview, coverPreview]);

  async function loadShop(silent = false) {
    if (!silent) setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/dashboard/shop', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load your shop.');
      setShop(result.shop);
      setForm(result.shop ? {
        name: result.shop.name,
        description: result.shop.description,
        location: result.shop.location,
        contactPhone: result.shop.contactPhone,
        whatsappNumber: result.shop.whatsappNumber ?? '',
        openingHours: result.shop.openingHours,
      } : {
        ...emptyForm,
        contactPhone: result.defaults.contactPhone,
        whatsappNumber: result.defaults.whatsappNumber,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your shop.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void loadShop();
  }, []);

  function updateHours(day: keyof ShopHours, update: Partial<ShopHours[keyof ShopHours]>) {
    setForm((current) => ({
      ...current,
      openingHours: {
        ...current.openingHours,
        [day]: { ...current.openingHours[day], ...update },
      },
    }));
  }

  function chooseImage(file: File | undefined, label: string, setFile: (value: File | null) => void) {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError(`${label} must be a JPEG, PNG, or WebP image.`);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(`${label} must be 5 MB or smaller.`);
      return;
    }
    setFile(file);
  }

  async function saveShop(action: 'save' | 'submit') {
    if (!formRef.current?.reportValidity()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const formData = new FormData();
      formData.set('action', action);
      formData.set('name', form.name);
      formData.set('description', form.description);
      formData.set('location', form.location);
      formData.set('contactPhone', form.contactPhone);
      formData.set('whatsappNumber', form.whatsappNumber);
      formData.set('openingHours', JSON.stringify(form.openingHours));
      if (logoFile) formData.set('logo', logoFile, logoFile.name);
      if (coverFile) formData.set('cover', coverFile, coverFile.name);
      const response = await fetch('/api/dashboard/shop', { method: 'PUT', body: formData });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to save your shop.');
      setLogoFile(null);
      setCoverFile(null);
      setNotice(action === 'submit' ? 'Your shop has been submitted for admin review.' : 'Your shop draft has been saved.');
      await loadShop(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save your shop.');
    } finally {
      setBusy(false);
    }
  }

  async function unpublishShop() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/dashboard/shop', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unpublish' }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to unpublish your shop.');
      setNotice('Your shop is no longer public.');
      await loadShop(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to unpublish your shop.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="flex items-center gap-2 py-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading your shop…</div>;

  return <div>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    {shop && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div><span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${shop.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-700' : shop.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : shop.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{shop.status === 'PENDING' ? 'Awaiting admin review' : shop.status}</span><p className="mt-2 text-xs text-slate-500"><Eye size={13} className="mr-1 inline" />{shop.viewsCount.toLocaleString()} shop views</p>{shop.rejectionReason && <p className="mt-1 text-xs text-rose-700">{shop.rejectionReason}</p>}</div>
      {shop.status === 'PUBLISHED' && <div className="flex gap-2"><Link href={`/shops/${shop.slug}`} prefetch={false} target="_blank" className="btn-secondary px-3 py-2.5 text-xs">View public shop</Link><button type="button" disabled={busy} onClick={() => void unpublishShop()} className="btn-secondary px-3 py-2.5 text-xs disabled:opacity-50">Unpublish</button></div>}
    </div>}
    {shop?.status === 'PUBLISHED' && <p className="mb-5 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">Saving changes will return your shop to draft. Submit it again for admin review before the updates become public.</p>}

    <form ref={formRef} onSubmit={(event: FormEvent) => { event.preventDefault(); void saveShop('save'); }} className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="relative h-44 bg-slate-100 sm:h-56">{(coverPreview || shop?.coverUrl) && <img src={coverPreview || shop?.coverUrl || ''} alt="Shop cover preview" className="h-full w-full object-cover" />}<label className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-extrabold text-slate-700 shadow"><Upload size={15} /> Upload cover photo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => chooseImage(event.target.files?.[0], 'Cover photo', setCoverFile)} /></label></div>
        <div className="flex flex-wrap items-end gap-4 p-5">
          <div className="-mt-12 flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-amber-50 shadow">{(logoPreview || shop?.logoUrl) ? <img src={logoPreview || shop?.logoUrl || ''} alt="Shop logo preview" className="h-full w-full object-cover" /> : <Store size={30} className="text-amber-700" />}</div>
          <label className="btn-secondary cursor-pointer px-3 py-2.5 text-xs"><Upload size={14} /> Upload logo<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => chooseImage(event.target.files?.[0], 'Logo', setLogoFile)} /></label>
          <span className="text-[11px] text-slate-400">JPEG, PNG, or WebP · 5 MB max</span>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5"><h2 className="text-lg font-extrabold text-mart">Shop details</h2><p className="mt-1 text-xs text-slate-500">These details appear on your public shop page after approval.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="label-base">Shop name</span><input className="input-base" required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="Your shop name" /></label>
          <label><span className="label-base">Location</span><input className="input-base" required minLength={2} maxLength={160} value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} placeholder="City or area" /></label>
          <label><span className="label-base">Contact phone</span><input className="input-base" required minLength={7} maxLength={30} value={form.contactPhone} onChange={(event) => setForm((current) => ({ ...current, contactPhone: event.target.value }))} placeholder="Phone buyers can reach you on" /></label>
          <label><span className="label-base">WhatsApp number <span className="font-medium text-slate-400">(optional)</span></span><input className="input-base" maxLength={30} value={form.whatsappNumber} onChange={(event) => setForm((current) => ({ ...current, whatsappNumber: event.target.value }))} placeholder="WhatsApp contact number" /></label>
          <label className="sm:col-span-2"><span className="label-base">Shop description</span><textarea className="input-base min-h-32 resize-y" required minLength={20} maxLength={3000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Tell visitors what your shop sells and what makes it special." /></label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4"><h2 className="text-lg font-extrabold text-mart">Opening hours</h2><p className="mt-1 text-xs text-slate-500">Set your local hours. Visitors see whether you are open and can expand to see all timings.</p></div>
        <div className="space-y-3">{SHOP_DAYS.map(({ key, label }) => {
          const hours = form.openingHours[key];
          return <div key={key} className="grid items-center gap-3 border-b border-slate-100 pb-3 last:border-0 sm:grid-cols-[110px_100px_1fr_1fr]">
            <span className="text-sm font-bold text-slate-700">{label}</span>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-500"><input type="checkbox" checked={hours.closed} onChange={(event) => updateHours(key, { closed: event.target.checked })} className="h-4 w-4 accent-[#FFC000]" /> Closed</label>
            <label className="text-xs font-semibold text-slate-500">Opens<input type="time" disabled={hours.closed} value={hours.open} onChange={(event) => updateHours(key, { open: event.target.value })} className="input-base mt-1 min-h-10 py-2 disabled:bg-slate-50 disabled:text-slate-300" /></label>
            <label className="text-xs font-semibold text-slate-500">Closes<input type="time" disabled={hours.closed} value={hours.close} onChange={(event) => updateHours(key, { close: event.target.value })} className="input-base mt-1 min-h-10 py-2 disabled:bg-slate-50 disabled:text-slate-300" /></label>
          </div>;
        })}</div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="submit" disabled={busy} className="btn-secondary disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin" /> : null} Save draft</button>
        <button type="button" disabled={busy} onClick={() => void saveShop('submit')} className="btn-primary disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin" /> : null} Submit for review</button>
      </div>
    </form>
  </div>;
}
