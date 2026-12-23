'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ArrowRight, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';

export default function AccountSecurityPage() {
  const router = useRouter();
  const { status } = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/signin?callbackUrl=%2Faccount%2Fsecurity');
  }, [status, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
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
      setMessage(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to change your password.');
    } finally {
      setBusy(false);
    }
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return <div className="container-page flex min-h-[420px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading account security…</div>;
  }

  return <div className="container-page min-h-[520px] py-12 sm:py-16">
    <div className="mx-auto max-w-xl">
      <Link href="/dashboard" className="text-sm font-bold text-slate-500 hover:text-mart">← Back to dashboard</Link>
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><KeyRound size={22} /></span>
        <p className="section-kicker mt-6">Account security</p>
        <h1 className="mt-2 text-2xl font-black tracking-[-.04em] text-mart">Change your password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Use your current password to set a new one. Choose at least 12 characters that you do not use elsewhere.</p>

        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block"><span className="label-base">Current password</span><input className="input-base" type="password" autoComplete="current-password" required maxLength={128} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label className="block"><span className="label-base">New password</span><input className="input-base" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <label className="block"><span className="label-base">Confirm new password</span><input className="input-base" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          {error && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
          {message && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full py-3.5 disabled:opacity-60">{busy ? <><LoaderCircle size={17} className="animate-spin" /> Updating…</> : <>Update password <ArrowRight size={17} /></>}</button>
        </form>
        <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Your password is stored as a secure bcrypt hash and is never displayed after this update.</p>
      </div>
    </div>
  </div>;
}
