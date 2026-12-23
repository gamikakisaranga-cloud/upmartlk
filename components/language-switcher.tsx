'use client';

import { useRouter } from 'next/navigation';
import { isLocale, localeLabels, locales } from '@/lib/i18n';
import { useLanguage } from '@/components/language-provider';

export function LanguageSwitcher({ mobile = false }: { mobile?: boolean }) {
  const { locale, setLocale } = useLanguage();
  const router = useRouter();

  function changeLanguage(value: string) {
    if (!isLocale(value)) throw new Error(`Unsupported locale: ${value}`);
    setLocale(value);
    router.refresh();
  }

  return <label className={mobile ? 'block' : 'inline-flex'}>
    {mobile && <span className="mb-1 block text-xs font-bold text-slate-500">Language / භාෂාව / மொழி</span>}
    <select
      value={locale}
      onChange={(event) => changeLanguage(event.target.value)}
      aria-label="Language / භාෂාව / மொழி"
      className={mobile
        ? 'input-base'
        : 'h-10 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-600 outline-none transition hover:border-amber-300'}
    >
      {locales.map((item) => <option key={item} value={item}>{localeLabels[item]}</option>)}
    </select>
  </label>;
}
