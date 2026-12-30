'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { BadgeCheck, Heart, LayoutDashboard, LogOut, MessageSquare, Settings, Store } from 'lucide-react';

const links = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/saved', label: 'Saved', icon: Heart },
  { href: '/messages', label: 'Messages', icon: MessageSquare },
  { href: '/account/settings', label: 'Settings', icon: Settings },
  { href: '/membership', label: 'Membership', icon: BadgeCheck },
];

export function AccountSidebar() {
  const pathname = usePathname();
  const [membershipApproved, setMembershipApproved] = useState(false);
  const [membershipError, setMembershipError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/membership-request', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load membership status.');
        return result;
      })
      .then((result) => {
        if (active) setMembershipApproved(result.request?.status === 'APPROVED');
      })
      .catch((cause: unknown) => {
        if (active) setMembershipError(cause instanceof Error ? cause.message : 'Unable to load membership status.');
      });
    return () => { active = false; };
  }, []);

  return <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-soft lg:sticky lg:top-28">
    <p className="px-3 pb-2 pt-1 text-xs font-extrabold uppercase tracking-wider text-slate-400">Account</p>
    <nav aria-label="Account navigation" className="grid gap-1">
      {membershipApproved && <Link href="/dashboard/shop" aria-current={pathname === '/dashboard/shop' ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition ${pathname === '/dashboard/shop' ? 'bg-amber-50 text-mart' : 'text-slate-600 hover:bg-slate-50 hover:text-mart'}`}>
        <Store size={17} className={pathname === '/dashboard/shop' ? 'text-amber-700' : 'text-slate-400'} />My Shop
      </Link>}
      {links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href === '/account/settings' && pathname.startsWith('/account/settings'));
        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition ${active ? 'bg-amber-50 text-mart' : 'text-slate-600 hover:bg-slate-50 hover:text-mart'}`}>
          <Icon size={17} className={active ? 'text-amber-700' : 'text-slate-400'} />{label}
        </Link>;
      })}
      <button type="button" onClick={() => void signOut({ callbackUrl: '/' })} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-bold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700">
        <LogOut size={17} className="text-slate-400" />Sign out
      </button>
      {membershipError && <p role="status" className="px-3 py-2 text-[10px] leading-4 text-rose-700">{membershipError}</p>}
    </nav>
  </aside>;
}
