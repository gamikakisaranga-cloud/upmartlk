'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, LoaderCircle, Send } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import type { Locale } from '@/lib/i18n';

type Message = { id: string; senderName: string; body: string; imageUrl: string | null; createdAt: string; isMine: boolean };
type ThreadData = { id: string; listingSlug: string; listingTitle: string; otherName: string };

function messageTime(value: string, locale: Locale) {
  return new Date(value).toLocaleString(`${locale}-LK`, { dateStyle: 'medium', timeStyle: 'short' });
}

export function MessageThread({ conversationId }: { conversationId: string }) {
  const { locale, t } = useLanguage();
  const [conversation, setConversation] = useState<ThreadData | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const shouldStickToBottom = useRef(true);

  const loadThread = useCallback(async (initial = false) => {
    try {
      const response = await fetch(`/api/messages/${encodeURIComponent(conversationId)}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 404) setConversation(null);
        throw new Error(result.error ?? 'Unable to load this conversation.');
      }
      setConversation(result.conversation);
      setMessages(result.messages);
      setError('');
      if (initial) window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' }), 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load this conversation.');
    } finally {
      if (initial) setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    void loadThread(true);
    const timer = window.setInterval(() => void loadThread(), 5000);
    return () => window.clearInterval(timer);
  }, [loadThread]);

  useEffect(() => {
    if (shouldStickToBottom.current) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    try {
      const response = await fetch(`/api/messages/${encodeURIComponent(conversationId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to send this message.');
      setBody('');
      shouldStickToBottom.current = true;
      await loadThread();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to send this message.');
    } finally {
      setSending(false);
    }
  }

  if (loading) return <div className="flex min-h-[420px] items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> {t('chat.loadingConversation')}</div>;
  if (!conversation) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><p role="alert" className="text-sm text-rose-700">{error || t('chat.notFound')}</p><Link href="/messages" className="btn-secondary mt-5"><ArrowLeft size={16} /> {t('chat.backToMessages')}</Link></div>;

  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
    <header className="border-b border-slate-100 p-4 sm:p-5">
      <Link href="/messages" className="mb-4 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-mart"><ArrowLeft size={15} /> {t('chat.allMessages')}</Link>
      <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-sm font-extrabold text-mart">{t('chat.with')} {conversation.otherName}</p><p className="mt-1 text-xs text-slate-500">{t('chat.regarding')} <Link className="font-bold text-amber-800 hover:underline" href={`/listings/${conversation.listingSlug}`}>{conversation.listingTitle}</Link></p></div><Link href={`/listings/${conversation.listingSlug}`} className="text-xs font-bold text-slate-500 hover:text-mart">{t('chat.viewListing')}</Link></div>
    </header>
    {error && <p role="alert" className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:mx-5">{error}</p>}
    <div ref={scrollRef} onScroll={() => {
      const element = scrollRef.current;
      if (element) shouldStickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 100;
    }} className="flex max-h-[60vh] min-h-[320px] flex-col gap-3 overflow-y-auto bg-slate-50/70 p-4 sm:p-5">
      {messages.length === 0 && <p className="my-auto text-center text-sm text-slate-500">{t('chat.startMessage')}</p>}
      {messages.map((message) => <article key={message.id} className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${message.isMine ? 'self-end rounded-br-md bg-amber-100 text-mart' : 'self-start rounded-bl-md border border-slate-200 bg-white text-slate-700'}`}>
        {message.imageUrl && <Link href={`/listings/${conversation.listingSlug}`} className="mb-2 block overflow-hidden rounded-xl"><img src={message.imageUrl} alt={`${conversation.listingTitle} listing photo`} className="max-h-56 w-full object-cover" /></Link>}
        <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
        <p className={`mt-2 text-[10px] ${message.isMine ? 'text-amber-900/60' : 'text-slate-400'}`}>{message.isMine ? t('chat.you') : message.senderName} · {messageTime(message.createdAt, locale)}</p>
      </article>)}
      <div ref={bottomRef} />
    </div>
    <form onSubmit={sendMessage} className="flex items-end gap-3 border-t border-slate-100 p-4 sm:p-5">
      <label className="min-w-0 flex-1"><span className="sr-only">{t('chat.yourMessage')}</span><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} rows={2} placeholder={t('chat.writeMessage')} className="input-base min-h-[52px] resize-y" /></label>
      <button type="submit" disabled={!body.trim() || sending} className="btn-primary min-h-[52px] px-4 disabled:cursor-not-allowed disabled:opacity-50">{sending ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />}<span className="hidden sm:inline">{t('chat.send')}</span></button>
    </form>
    <p className="px-4 pb-4 text-[11px] text-slate-400 sm:px-5">{t('chat.refreshWarning')}</p>
  </section>;
}
