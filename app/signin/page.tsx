'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, useSession } from 'next-auth/react';
import { ArrowRight, BadgeCheck, Eye, EyeOff, LoaderCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Brand } from '@/components/brand';
import { useLanguage } from '@/components/language-provider';

export default function SignInPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { data: session } = useSession();
  const [registerMode, setRegisterMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [callbackUrl, setCallbackUrl] = useState('/account');
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', password: '' });

  useEffect(() => {
    const url = new URLSearchParams(window.location.search).get('callbackUrl');
    if (url && url.startsWith('/') && !url.startsWith('//')) setCallbackUrl(url);
  }, []);
  useEffect(() => { if (session?.user) router.replace(callbackUrl); }, [session, callbackUrl, router]);

  function update(key: keyof typeof form, value: string) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError(''); setMessage('');
    try {
      if (registerMode) {
        const response = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Could not create your account.');
        setRegisterMode(false); setMessage('Account created. Sign in with your new details to continue.');
      } else {
        const result = await signIn('credentials', { email: form.email, password: form.password, redirect: false, callbackUrl });
        if (!result || result.error) throw new Error('Email or password is incorrect.');
        const destination = new URL(result.url ?? callbackUrl, window.location.origin);
        if (destination.origin !== window.location.origin) throw new Error('Unable to continue to the requested page.');
        window.dispatchEvent(new Event('upmart:welcome'));
        router.push(`${destination.pathname}${destination.search}${destination.hash}`);
        router.refresh();
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.'); }
    finally { setLoading(false); }
  }

  return <div className="container-page flex min-h-[690px] items-center justify-center py-10 sm:py-14">
    <div className="grid w-full max-w-[980px] overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_20px_65px_rgba(30,35,42,.08)] md:grid-cols-[.92fr_1.08fr]">
      <section className="relative hidden min-h-[570px] flex-col justify-between overflow-hidden bg-[#1E232A] p-9 text-white md:flex lg:p-11">
        <div className="pointer-events-none absolute -right-32 -top-12 h-80 w-80 rounded-full bg-brand/15 blur-3xl" /><div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-white/5 blur-3xl" />
        <div className="relative"><Brand footer /><span className="mt-12 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[.06] px-3 py-1.5 text-[10px] font-black uppercase tracking-[.14em] text-brand"><Sparkles size={12} /> {t('home.marketplace')}</span><h1 className="mt-5 max-w-sm text-4xl font-black leading-[1.06] tracking-[-.06em]">{t('home.gotSomething')} <span className="text-brand">{t('home.passItOn')}</span></h1><p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">{t('auth.signInDescription')}</p></div>
        <div className="relative space-y-3"><div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] p-3.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-mart"><BadgeCheck size={18} /></span><span><strong className="block text-xs font-extrabold">{t('footer.alwaysFree')}</strong><span className="mt-1 block text-[11px] text-slate-400">{t('home.noListingFees')}</span></span></div><div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.05] p-3.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300"><ShieldCheck size={18} /></span><span><strong className="block text-xs font-extrabold">{t('auth.signInWelcome')}</strong><span className="mt-1 block text-[11px] text-slate-400">{t('auth.signInDescription')}</span></span></div><p className="pt-3 text-[10px] text-slate-500">{t('footer.madeForSriLanka')}</p></div>
      </section>
      <section className="p-6 sm:p-10 lg:p-12">
        <div className="mb-8 md:hidden"><Brand /></div>
        <p className="section-kicker">{t('auth.signInWelcome')}</p><h2 className="mt-2 text-2xl font-black tracking-[-.05em] text-mart">{registerMode ? t('auth.createAccount') : t('auth.welcomeBack')}<span className="text-amber-500">.</span></h2><p className="mt-2 text-sm leading-6 text-slate-500">{registerMode ? t('auth.joinCommunity') : t('auth.signInDescription')}</p>
        <form className="mt-7 space-y-4" onSubmit={submit}>
          {registerMode && <label className="block"><span className="label-base">{t('auth.fullName')}</span><input className="input-base" autoComplete="name" required minLength={2} maxLength={120} value={form.fullName} onChange={(event) => update('fullName', event.target.value)} placeholder={t('auth.yourFullName')} /></label>}
          <label className="block"><span className="label-base">{t('auth.email')}</span><input className="input-base" type="email" autoComplete="email" required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label>
          {registerMode && <label className="block"><span className="label-base">{t('auth.phone')} <span className="font-medium text-slate-400">({t('auth.optional')})</span></span><input className="input-base" type="tel" autoComplete="tel" value={form.phoneNumber} onChange={(event) => update('phoneNumber', event.target.value)} placeholder="077 123 4567" /></label>}
          <label className="block"><span className="label-base">{t('auth.password')}</span><div className="relative"><input className="input-base pr-12" type={showPassword ? 'text' : 'password'} autoComplete={registerMode ? 'new-password' : 'current-password'} required minLength={registerMode ? 10 : 1} maxLength={128} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={registerMode ? 'At least 10 characters' : t('auth.enterPassword')} /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-3.5 text-slate-400 hover:text-mart">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          {error && <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-xs font-semibold leading-5 text-rose-700">{error}</div>}
          {message && <div role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-xs font-semibold leading-5 text-emerald-800">{message}</div>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 disabled:cursor-wait disabled:opacity-60">{loading ? <><LoaderCircle size={17} className="animate-spin" /> {t('auth.wait')}</> : <>{registerMode ? t('auth.createAccount') : t('header.signIn')} <ArrowRight size={17} /></>}</button>
        </form>
        <div className="mt-6 text-center text-xs text-slate-500">{registerMode ? t('auth.alreadyHaveAccount') : t('auth.newToUpmart')} <button onClick={() => { setRegisterMode((current) => !current); setError(''); setMessage(''); }} className="font-extrabold text-amber-700 hover:text-amber-800">{registerMode ? t('header.signIn') : t('auth.createAccountAction')}</button></div>
        <p className="mt-7 text-center text-[10px] leading-5 text-slate-400">{t('auth.continueAgree')} <Link href="/terms" className="underline underline-offset-2">{t('footer.terms')}</Link> {t('auth.and')} <Link href="/privacy" className="underline underline-offset-2">{t('footer.privacy')}</Link>.</p>
      </section>
    </div>
  </div>;
}
