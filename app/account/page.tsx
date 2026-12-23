import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BadgeCheck, Heart, LayoutDashboard, MessageSquare, Settings } from 'lucide-react';
import { AccountSidebar } from '@/components/account-sidebar';
import { getActiveUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await getActiveUser();
  if (!user) redirect('/signin?callbackUrl=%2Faccount');

  const shortcuts = [
    { href: '/dashboard', title: 'Dashboard', description: 'Manage your listings and their status.', icon: LayoutDashboard },
    { href: '/saved', title: 'Saved', description: 'Return to listings you have saved.', icon: Heart },
    { href: '/messages', title: 'Messages', description: 'Chat with buyers and sellers about listings.', icon: MessageSquare },
    { href: '/account/settings', title: 'Settings', description: 'Update your profile, location, and password.', icon: Settings },
    { href: '/membership', title: 'Membership', description: 'See your UpMart membership and benefits.', icon: BadgeCheck },
  ];

  return <div className="container-page min-h-[560px] py-10 sm:py-14">
    <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <AccountSidebar />
      <main>
        <p className="section-kicker">Your UpMart account</p>
        <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">Welcome, {user.fullName}</h1>
        <p className="mt-2 text-sm text-slate-500">Choose an account section to continue.</p>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {shortcuts.map(({ href, title, description, icon: Icon }) => <Link key={href} href={href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-amber-200">
            <Icon size={20} className="text-amber-700" />
            <h2 className="mt-4 font-extrabold text-mart">{title}</h2>
            <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
          </Link>)}
        </div>
      </main>
    </div>
  </div>;
}
