'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, MessageSquare, RefreshCw } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import type { Locale } from '@/lib/i18n';

type ConversationSummary = {
  id: string;
  listingSlug: string;
  listingTitle: string;
  otherName: string;
  lastMessage: string;
  lastMessageAt: string | null;
  isLastMessageMine: boolean;
  unreadCount: number;
};

function messageTime(value: string | null, locale: Locale) {
  if (!value) return '';
  return new Date(value).toLocaleString(`${locale}-LK`, { dateStyle: 'medium', timeStyle: 'short' });
}

export function MessagesInbox() {
  const { locale, t } = useLanguage();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  async function loadMessages(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/messages', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load messages.');
      setConversations(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadMessages();
    const timer = window.setInterval(() => void loadMessages(true), 15000);
    return () => window.clearInterval(timer);
  }, []);

  return <section className="mt-6">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div><h2 className="text-xl font-black text-mart">{t('chat.yourConversations')}</h2><p className="mt-1 text-sm text-slate-500">{t('chat.description')}</p></div>
      <button onClick={() => void loadMessages(true)} disabled={refreshing} aria-label="Refresh messages" className="btn-secondary px-3">{refreshing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}</button>
    </div>
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> {t('chat.loading')}</div>
      : conversations.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><MessageSquare size={24} className="mx-auto text-slate-400" /><p className="mt-3 font-bold text-mart">{t('chat.noConversations')}</p><p className="mt-1 text-sm text-slate-500">{t('chat.startHint')}</p><Link href="/ads" className="btn-primary mt-5">{t('chat.browseListings')}</Link></div>
        : <div className="space-y-3">{conversations.map((conversation) => <Link key={conversation.id} href={`/messages/${conversation.id}`} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-amber-200 hover:shadow-soft">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800"><MessageSquare size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center justify-between gap-2"><span className="truncate font-extrabold text-mart">{conversation.otherName}</span><span className="text-xs text-slate-400">{conversation.lastMessageAt ? messageTime(conversation.lastMessageAt, locale) : t('chat.noMessages')}</span></span>
            <span className="mt-1 block truncate text-xs font-semibold text-slate-500">{conversation.listingTitle}</span>
            <span className="mt-1 block truncate text-sm text-slate-600">{conversation.isLastMessageMine ? `${t('chat.you')}: ` : ''}{conversation.lastMessage || t('chat.started')}</span>
          </span>
          {conversation.unreadCount > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-400 px-2 text-xs font-black text-mart">{conversation.unreadCount}</span>}
        </Link>)}</div>}
  </section>;
}
