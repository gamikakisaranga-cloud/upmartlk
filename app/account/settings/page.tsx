'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { ArrowRight, KeyRound, LoaderCircle, Save, Settings, ShieldAlert, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { DISTRICTS_BY_PROVINCE, PROVINCES } from '@/lib/locations';
import { AccountSidebar } from '@/components/account-sidebar';

type Profile = { fullName: string; email: string; province: string; district: string; city: string };
const emptyProfile: Profile = { fullName: '', email: '', province: '', district: '', city: '' };

export default function AccountSettingsPage() {
  const router = useRouter();
  const { status, update } = useSession();
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/signin?callbackUrl=%2Faccount%2Fsettings');
      return;
    }
    if (status !== 'authenticated') return;
    let alive = true;
    fetch('/api/account/profile').then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load your account settings.');
      if (alive) setProfile({ ...emptyProfile, ...result.data });
    }).catch((cause: Error) => {
      if (alive) setProfileError(cause.message);
    }).finally(() => {
      if (alive) setLoadingProfile(false);
    });
    return () => { alive = false; };
  }, [status, router]);

  function updateProfile(key: keyof Profile, value: string) {
    setProfile((current) => ({
      ...current,
      [key]: value,
      ...(key === 'province' ? { district: '' } : {}),
    }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setProfileBusy(true);
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: profile.fullName,
          province: profile.province,
          district: profile.district,
          city: profile.city,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to update your profile.');
      setProfile((current) => ({ ...current, ...result.data }));
      await update({ name: result.data.fullName });
      setProfileMessage(result.message);
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Unable to update your profile.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      const response = await fetch('/api/account/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to change your password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage(result.message);
    } catch (cause) {
      setPasswordError(cause instanceof Error ? cause.message : 'Unable to change your password.');
    } finally {
      setPasswordBusy(false);
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError('');
    if (deleteConfirmation !== 'DELETE') {
      setDeleteError('Type DELETE exactly to confirm that you want to close your account.');
      return;
    }
    setDeleteBusy(true);
    try {
      const response = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to delete your account.');
      await signOut({ callbackUrl: '/' });
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'Unable to delete your account.');
      setDeleteBusy(false);
    }
  }

  if (status === 'loading' || status === 'unauthenticated' || loadingProfile) {
    return <div className="container-page flex min-h-[420px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading account settings…</div>;
  }

  return <div className="container-page min-h-[520px] py-10 sm:py-14"><div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"><AccountSidebar /><main className="min-w-0">
    <div className="mx-auto max-w-3xl">
      <div className="mt-6 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><Settings size={22} /></span><div><p className="section-kicker">Your account</p><h1 className="mt-1 text-3xl font-black tracking-[-.05em] text-mart">Settings</h1></div></div>

      {profileError && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{profileError}</p>}
      <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
        <div className="flex items-center gap-2"><UserRound size={18} className="text-amber-700" /><h2 className="text-lg font-black text-mart">Profile details</h2></div>
        <p className="mt-1 text-sm text-slate-500">Keep your name and preferred location up to date.</p>
        <form onSubmit={saveProfile} className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="label-base">Full name</span><input className="input-base" autoComplete="name" required minLength={2} maxLength={150} value={profile.fullName} onChange={(event) => updateProfile('fullName', event.target.value)} /></label>
          <label className="block sm:col-span-2"><span className="label-base">Email address</span><input className="input-base bg-slate-50 text-slate-500" type="email" value={profile.email} readOnly /><span className="mt-1 block text-xs text-slate-400">Email address cannot be changed here.</span></label>
          <label className="block"><span className="label-base">Province</span><select className="input-base" value={profile.province} onChange={(event) => updateProfile('province', event.target.value)}><option value="">Select province (optional)</option>{PROVINCES.map((province) => <option key={province} value={province}>{province}</option>)}</select></label>
          <label className="block"><span className="label-base">District</span><select className="input-base" value={profile.district} onChange={(event) => updateProfile('district', event.target.value)} disabled={!profile.province}><option value="">Select district (optional)</option>{(DISTRICTS_BY_PROVINCE[profile.province] ?? []).map((district) => <option key={district} value={district}>{district}</option>)}</select></label>
          <label className="block sm:col-span-2"><span className="label-base">City or area</span><input className="input-base" autoComplete="address-level2" maxLength={120} value={profile.city} onChange={(event) => updateProfile('city', event.target.value)} placeholder="e.g. Nugegoda" /><span className="mt-1 block text-xs text-slate-400">Your location is optional and can be cleared at any time.</span></label>
          {profileMessage && <p role="status" className="sm:col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{profileMessage}</p>}
          <div className="sm:col-span-2"><button type="submit" disabled={profileBusy || !profile.email} className="btn-primary disabled:opacity-60">{profileBusy ? <><LoaderCircle size={16} className="animate-spin" /> Saving…</> : <><Save size={16} /> Save profile</>}</button></div>
        </form>
      </section>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
        <div className="flex items-center gap-2"><KeyRound size={18} className="text-amber-700" /><h2 className="text-lg font-black text-mart">Change password</h2></div>
        <p className="mt-1 text-sm text-slate-500">Choose a password of at least 12 characters.</p>
        <form onSubmit={changePassword} className="mt-6 space-y-4">
          <label className="block"><span className="label-base">Current password</span><input className="input-base" type="password" autoComplete="current-password" required maxLength={128} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label className="block"><span className="label-base">New password</span><input className="input-base" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <label className="block"><span className="label-base">Confirm new password</span><input className="input-base" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          {passwordError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{passwordError}</p>}
          {passwordMessage && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{passwordMessage}</p>}
          <button type="submit" disabled={passwordBusy} className="btn-primary disabled:opacity-60">{passwordBusy ? <><LoaderCircle size={16} className="animate-spin" /> Updating…</> : <>Update password <ArrowRight size={16} /></>}</button>
        </form>
        <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Passwords are stored as secure bcrypt hashes and are never displayed.</p>
      </section>

      <section className="mt-5 rounded-3xl border border-rose-200 bg-white p-6 shadow-soft sm:p-8">
        <div className="flex items-center gap-2"><ShieldAlert size={18} className="text-rose-600" /><h2 className="text-lg font-black text-mart">Delete account</h2></div>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">This permanently deletes your account, your listings, and saved-listing records. This cannot be undone.</p>
        <button type="button" onClick={() => { setDeleteError(''); setDeleteOpen(true); }} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-extrabold text-rose-700 transition hover:bg-rose-50"><Trash2 size={16} /> Delete my account</button>
      </section>
    </div>

    {deleteOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleteBusy) setDeleteOpen(false); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-account-title" className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 size={21} /></span><button type="button" disabled={deleteBusy} onClick={() => setDeleteOpen(false)} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        <h2 id="delete-account-title" className="mt-5 text-xl font-black text-mart">Permanently delete your account?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Your account, all of your ads, and saved listings will be removed. Enter your password and type <strong>DELETE</strong> to continue.</p>
        <form onSubmit={deleteAccount} className="mt-5 space-y-4">
          <label className="block"><span className="label-base">Current password</span><input className="input-base" type="password" autoComplete="current-password" required maxLength={128} value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} /></label>
          <label className="block"><span className="label-base">Type DELETE to confirm</span><input className="input-base" required value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} /></label>
          {deleteError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{deleteError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" disabled={deleteBusy} onClick={() => setDeleteOpen(false)} className="btn-secondary justify-center">Cancel</button><button type="submit" disabled={deleteBusy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-rose-700 disabled:opacity-60">{deleteBusy ? <><LoaderCircle size={16} className="animate-spin" /> Deleting…</> : 'Permanently delete account'}</button></div>
        </form>
      </section>
    </div>}
  </main></div></div>;
}