'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Check, LoaderCircle, RefreshCw, X } from 'lucide-react';

type MembershipRequest = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
};

export function AdminMembershipRequests() {
  const [requests, setRequests] = useState<MembershipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function loadRequests(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/membership', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to load membership requests.');
      setRequests(result.requests);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load membership requests.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadRequests();
    const timer = window.setInterval(() => void loadRequests(true), 15000);
    return () => window.clearInterval(timer);
  }, []);

  async function reviewRequest(requestId: string, status: 'APPROVED' | 'REJECTED') {
    setBusyId(requestId);
    setError('');
    try {
      const response = await fetch('/api/admin/membership', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to review this request.');
      setRequests((current) => current.map((request) => request.id === requestId
        ? { ...request, status, reviewedAt: new Date().toISOString() }
        : request));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to review this request.');
    } finally {
      setBusyId('');
    }
  }

  const pendingCount = requests.filter((request) => request.status === 'PENDING').length;
  return <section className="mt-5">
    <div className="mb-5 flex items-center justify-between gap-3">
      <div><h2 className="text-xl font-black text-mart">Membership requests</h2><p className="mt-1 text-sm text-slate-500">{pendingCount} request{pendingCount === 1 ? '' : 's'} awaiting review.</p></div>
      <button onClick={() => void loadRequests(true)} disabled={refreshing} aria-label="Refresh membership requests" className="btn-secondary px-3">{refreshing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}</button>
    </div>
    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading requests…</div>
      : requests.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No membership requests have been submitted.</p>
        : <div className="space-y-3">{requests.map((request) => <article key={request.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${request.status === 'PENDING' ? 'bg-amber-50 text-amber-700' : request.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><BadgeCheck size={19} /></span>
            <div className="min-w-0"><p className="truncate font-extrabold text-mart">{request.fullName}</p><p className="mt-1 truncate text-sm text-slate-600">{request.email}</p><p className="mt-1 text-xs text-slate-500">Requested {new Date(request.requestedAt).toLocaleString()}</p></div>
          </div>
          {request.status === 'PENDING' ? <div className="flex items-center gap-2">
            <button disabled={busyId === request.id} onClick={() => void reviewRequest(request.id, 'APPROVED')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50">{busyId === request.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} Accept</button>
            <button disabled={busyId === request.id} onClick={() => void reviewRequest(request.id, 'REJECTED')} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-extrabold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><X size={15} /> Decline</button>
          </div> : <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-extrabold ${request.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{request.status === 'APPROVED' ? 'Approved' : 'Declined'}</span>}
        </article>)}</div>}
  </section>;
}
