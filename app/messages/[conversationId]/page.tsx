import { redirect } from 'next/navigation';
import { AccountSidebar } from '@/components/account-sidebar';
import { MessageThread } from '@/components/message-thread';
import { getActiveUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ConversationPage({ params }: { params: { conversationId: string } }) {
  const user = await getActiveUser();
  if (!user) redirect(`/signin?callbackUrl=${encodeURIComponent(`/messages/${params.conversationId}`)}`);

  return <div className="container-page min-h-[560px] py-10 sm:py-14">
    <div className="grid items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <AccountSidebar />
      <main>
        <p className="section-kicker">Private conversation</p>
        <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">Messages</h1>
        <div className="mt-6"><MessageThread conversationId={params.conversationId} /></div>
      </main>
    </div>
  </div>;
}
