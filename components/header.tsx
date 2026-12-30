'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Menu, Search, MapPin, Plus, UserRound, X, ShieldCheck, MessageSquare } from 'lucide-react';
import { Brand } from '@/components/brand';
import { ALL_DISTRICTS } from '@/lib/locations';
import { useLanguage } from '@/components/language-provider';
import { LanguageSwitcher } from '@/components/language-switcher';

export function Header() {
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();
  const [district, setDistrict] = useState('');
  const [query, setQuery] = useState('');
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setDistrict(params.get('district') ?? '');
    setQuery(params.get('q') ?? '');
  }, []);

  useEffect(() => {
    let timeout: number | undefined;
    function showWelcome() {
      setWelcomeVisible(true);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setWelcomeVisible(false), 6000);
    }
    window.addEventListener('upmart:welcome', showWelcome);
    return () => {
      window.removeEventListener('upmart:welcome', showWelcome);
      window.clearTimeout(timeout);
    };
  }, []);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (district) params.set('district', district);
    router.push(`/ads?${params.toString()}`);
    setMenuOpen(false);
  }

  return (
    <header className="glass-header sticky top-0 z-50">
      {welcomeVisible && <div role="status" aria-live="polite" className="fixed right-4 top-4 z-[110] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xl sm:right-6 sm:top-6">
        <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" />
        <p className="text-sm font-semibold text-mart">{t('header.welcome')}{session?.user?.name ? `, ${session.user.name}` : ` ${t('header.welcomeToUpmart')}`}! {t('header.signedIn')}</p>
        <button type="button" onClick={() => setWelcomeVisible(false)} aria-label="Dismiss welcome message" className="ml-1 text-slate-400 hover:text-mart"><X size={17} /></button>
      </div>}
      <div className="container-page">
        <div className="flex h-[76px] items-center gap-5">
          <Brand />
          <form onSubmit={submitSearch} className="hidden min-w-0 flex-1 items-center rounded-2xl border border-slate-200 bg-white/90 p-1.5 shadow-[0_3px_14px_rgba(30,35,42,.035)] lg:flex">
            <label className="flex min-w-[152px] items-center gap-2 border-r border-slate-200 px-3 text-sm text-slate-600">
              <MapPin size={16} className="text-[#D6A000]" />
              <select value={district} onChange={(e) => setDistrict(e.target.value)} aria-label={t('header.searchDistrict')} className="w-full bg-transparent py-2 outline-none">
                <option value="">{t('header.allSriLanka')}</option>
                {ALL_DISTRICTS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
              <Search size={17} className="shrink-0 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('header.searchPlaceholder')} aria-label={t('header.searchListings')} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-slate-400" />
            </div>
            <button type="submit" className="rounded-xl bg-mart px-5 py-3 text-sm font-bold text-white transition hover:bg-black">{t('header.search')}</button>
          </form>

          <nav className="ml-auto hidden items-center gap-5 md:flex">
            <LanguageSwitcher />
            <Link href="/#categories" className="text-sm font-semibold text-slate-600 transition hover:text-mart">{t('header.categories')}</Link>
            {session?.user ? <>
              <Link href="/account" className="text-sm font-semibold text-slate-600 hover:text-mart">{t('header.account')}</Link>
              <Link href="/messages" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-mart"><MessageSquare size={16} /> {t('header.messages')}</Link>
              {session.user.role === 'ADMIN' && <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-mart"><ShieldCheck size={16} /> {t('header.admin')}</Link>}
            </> : <Link href="/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-mart"><UserRound size={16} /> {t('header.signIn')}</Link>}
            <Link href="/post-ad" className="btn-primary whitespace-nowrap"><Plus size={17} strokeWidth={2.7} /> {t('header.postFreeAd')}</Link>
          </nav>

          <button onClick={() => setMenuOpen((current) => !current)} className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white md:hidden" aria-label={menuOpen ? t('header.closeMenu') : t('header.openMenu')}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <form onSubmit={submitSearch} className="flex items-center gap-2 pb-3 lg:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <Search size={17} className="shrink-0 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('header.searchUpmart')} aria-label={t('header.searchListings')} className="min-w-0 flex-1 bg-transparent text-base outline-none" />
          </div>
          <button type="submit" className="flex h-[43px] w-[46px] items-center justify-center rounded-xl bg-mart text-white" aria-label={t('header.search')}><Search size={18} /></button>
        </form>
        {menuOpen && <div className="border-t border-slate-200 py-4 md:hidden">
          <div className="grid gap-2">
            <LanguageSwitcher mobile />
            <label className="text-xs font-bold text-slate-500">{t('header.searchDistrict')}</label>
            <select value={district} onChange={(e) => setDistrict(e.target.value)} className="input-base"><option value="">{t('header.allSriLanka')}</option>{ALL_DISTRICTS.map((item) => <option key={item}>{item}</option>)}</select>
            <Link onClick={() => setMenuOpen(false)} href="/#categories" className="rounded-xl px-3 py-3 text-sm font-semibold hover:bg-slate-100">{t('header.browseCategories')}</Link>
            {session?.user ? <>
              <Link onClick={() => setMenuOpen(false)} href="/account" className="rounded-xl px-3 py-3 text-sm font-semibold hover:bg-slate-100">{t('header.account')}</Link>
              <Link onClick={() => setMenuOpen(false)} href="/messages" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-slate-100"><MessageSquare size={16} /> {t('header.messages')}</Link>
              {session.user.role === 'ADMIN' && <Link onClick={() => setMenuOpen(false)} href="/admin" className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold hover:bg-slate-100"><ShieldCheck size={16} /> {t('header.adminPanel')}</Link>}
            </> : <Link onClick={() => setMenuOpen(false)} href="/signin" className="rounded-xl px-3 py-3 text-sm font-semibold hover:bg-slate-100">{t('header.signInCreateAccount')}</Link>}
            <Link onClick={() => setMenuOpen(false)} href="/post-ad" className="btn-primary mt-1"><Plus size={17} /> {t('header.postFreeAd')}</Link>
          </div>
        </div>}
      </div>
    </header>
  );
}
