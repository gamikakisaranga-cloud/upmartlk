import { redirect } from 'next/navigation';
import { AccountSidebar } from '@/components/account-sidebar';
import { MemberShopManager } from '@/components/member-shop-manager';
import { getActiveUser } from '@/lib/auth';
import { queryRows } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export default async function MyShopPage() {
  const user = await getActiveUser();
  if (!user) redirect('/signin?callbackUrl=%2Fdashboard%2Fshop');
  const membership = await queryRows(
    'SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1',
    [user.id],
  );
  if (membership[0]?.status !== 'APPROVED') redirect('/membership');

  return <div className="container-page min-h-[520px] py-10 sm:py-14">
    <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <AccountSidebar />
      <main className="min-w-0">
        <p className="section-kicker">Your UpMart account</p>
        <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">My Shop</h1>
        <p className="mt-2 text-sm text-slate-500">Build a public page for your shop and the listings you sell.</p>
        <div className="mt-7"><MemberShopManager /></div>
      </main>
    </div>
  </div>;
}
