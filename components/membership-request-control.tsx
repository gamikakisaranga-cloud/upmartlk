'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, LoaderCircle } from 'lucide-react';

type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

const statusCopy: Record<RequestStatus, string> = {
  PENDING: 'Your request is waiting for an administrator to review it.',
  APPROVED: 'Your membership request has been approved.',
  REJECTED: 'Your request was declined. You can submit a new request.',
};

export function MembershipRequestControl() {
  const [status, setStatus] = useState<RequestStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/membership-request', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load your membership request.');
        if (active) setStatus(result.request?.status ?? null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load your membership request.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function submitRequest() {
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/membership-request', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to submit your membership request.');
      setStatus(result.status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your membership request.');
    } finally {
      setSubmitting(false);
    }
  }

  return <section className="mt-6 rounded-2xl border border-white/10 bg-white/[.06] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <BadgeCheck size={19} className="mt-0.5 shrink-0 text-brand" />
        <div>
          <p className="text-sm font-extrabold text-white">Membership request</p>
          <p role={error ? 'alert' : 'status'} className={`mt-1 text-xs leading-5 ${error ? 'text-rose-200' : 'text-slate-300'}`}>
            {error || (loading ? 'Checking your request…' : status ? statusCopy[status] : 'Send a request to the UpMart admin for membership approval.')}
          </p>
        </div>
      </div>
      {!loading && status !== 'PENDING' && status !== 'APPROVED' && <button onClick={() => void submitRequest()} disabled={submitting} className="btn-primary shrink-0 px-4 py-2.5 text-sm disabled:opacity-60">
        {submitting && <LoaderCircle size={16} className="animate-spin" />}
        {status === 'REJECTED' ? 'Request again' : 'Request membership'}
      </button>}
      {status === 'PENDING' && <span className="rounded-full bg-amber-300/15 px-3 py-1.5 text-xs font-extrabold text-amber-200">Pending review</span>}
      {status === 'APPROVED' && <span className="rounded-full bg-emerald-300/15 px-3 py-1.5 text-xs font-extrabold text-emerald-200">Approved</span>}
    </div>
  </section>;
}
