import { redirect } from 'next/navigation';
import { BadgeCheck, Check, CircleDollarSign, ShieldCheck, Sparkles } from 'lucide-react';
import { AccountSidebar } from '@/components/account-sidebar';
import { MembershipRequestControl } from '@/components/membership-request-control';
import { getActiveUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function MembershipPage() {
  const user = await getActiveUser();
  if (!user) redirect('/signin?callbackUrl=%2Fmembership');

  const benefits = [
    'Post free listings across all marketplace categories',
    'Manage, update, and mark your listings as sold',
    'Create and publish a public member shop',
    'Save listings and contact sellers',
    'Access your account settings and listing dashboard',
  ];

  return <div className="container-page min-h-[560px] py-10 sm:py-14">
    <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <AccountSidebar />
      <main className="min-w-0">
      <p className="section-kicker">Your UpMart account</p>
      <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">Membership</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">Your membership keeps your buying and selling tools together in one place.</p>

      <section className="relative mt-8 overflow-hidden rounded-[28px] bg-[#1E232A] p-6 text-white shadow-soft sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand/15 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-extrabold text-emerald-200"><BadgeCheck size={15} /> UpMart membership</span>
            <h2 className="mt-5 text-3xl font-black tracking-tight">UpMart Community</h2>
            <p className="mt-2 text-sm text-slate-300">Welcome, {user.fullName}.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[.06] px-5 py-4 text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Membership fee</p>
            <p className="mt-1 flex items-center gap-1.5 text-2xl font-black"><CircleDollarSign size={21} className="text-brand" /> Free</p>
          </div>
        </div>
        <div className="relative mt-8 border-t border-white/10 pt-6">
          <p className="flex items-center gap-2 text-sm font-extrabold"><Sparkles size={16} className="text-brand" /> Membership benefits</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2.5 text-sm leading-5 text-slate-200"><Check size={17} className="mt-0.5 shrink-0 text-emerald-300" /> {benefit}</li>)}
          </ul>
        </div>
        <MembershipRequestControl />
      </section>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900"><ShieldCheck size={19} className="mt-0.5 shrink-0 text-emerald-700" /><p><strong>No payment or renewal is required.</strong> Membership requests are free and reviewed by an administrator.</p></div>
      </main>
    </div>
  </div>;
}