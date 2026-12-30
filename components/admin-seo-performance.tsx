'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, LoaderCircle, RefreshCw } from 'lucide-react';

type KeywordGroup = {
  id: string;
  label: string;
  intent: string;
  targets: readonly string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
  observedQueries: number;
  hasData: boolean;
};

type LandingPage = { key: string; clicks: number; impressions: number; ctr: number; position: number };
type QueryRow = { key: string; clicks: number; impressions: number; ctr: number; position: number };
type Report = {
  configured: boolean;
  message?: string;
  error?: string;
  source?: string;
  country?: string;
  startDate?: string;
  endDate?: string;
  keywordGroups: KeywordGroup[];
  topQueries: QueryRow[];
  landingPages: LandingPage[];
};

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-LK').format(value);
}

export function AdminSeoPerformance() {
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/seo-performance', { cache: 'no-store' });
      const result = await response.json() as Report;
      if (!response.ok) throw new Error(result.error ?? 'Unable to load Google Search Console data.');
      setReport(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load Google Search Console data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  if (loading) return <div className="mt-6 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Loading Search Console data…</div>;
  if (error) return <p role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>;
  if (!report) return null;

  return <section className="mt-6 space-y-5">
    {!report.configured
      ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-extrabold text-amber-950">Google Search Console is not connected</h2>
          <p className="mt-2 text-sm leading-6 text-amber-900">{report.message}</p>
          <p className="mt-3 text-xs leading-5 text-amber-900">Required server variables: GOOGLE_SEARCH_CONSOLE_PROPERTY, GOOGLE_SEARCH_CONSOLE_CLIENT_ID, GOOGLE_SEARCH_CONSOLE_CLIENT_SECRET, and GOOGLE_SEARCH_CONSOLE_REFRESH_TOKEN. Grant the OAuth user read-only access to the verified property.</p>
        </div>
      : <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div><p className="font-extrabold text-mart">{report.source} · Sri Lanka</p><p className="mt-1 text-xs text-slate-500">{report.startDate} through {report.endDate} · Web search · country-filtered Search Console data</p></div>
            <button type="button" onClick={() => void load()} className="btn-secondary px-3 py-2.5" aria-label="Refresh Search Console data"><RefreshCw size={15} /></button>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="p-3">Keyword group / target phrases</th><th className="p-3">Intent</th><th className="p-3">Clicks</th><th className="p-3">Impressions</th><th className="p-3">CTR</th><th className="p-3">Avg. position</th><th className="p-3">Queries observed</th><th className="p-3">Signal</th></tr></thead>
              <tbody>{report.keywordGroups.map((group) => {
                const opportunity = group.hasData && group.impressions >= 10 && group.position !== null && group.position > 4 && group.position <= 20;
                return <tr key={group.id} className="border-b border-slate-100 last:border-0"><td className="p-3"><p className="font-extrabold text-mart">{group.label}</p><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{group.targets.join(' · ')}</p></td><td className="p-3 text-xs">{group.intent}</td><td className="p-3">{group.hasData ? formatNumber(group.clicks) : '—'}</td><td className="p-3">{group.hasData ? formatNumber(group.impressions) : '—'}</td><td className="p-3">{group.hasData ? `${(group.ctr * 100).toFixed(2)}%` : '—'}</td><td className="p-3">{group.position === null ? '—' : group.position.toFixed(1)}</td><td className="p-3">{group.hasData ? group.observedQueries : 'No data'}</td><td className="p-3 text-xs">{opportunity ? 'Review page' : '—'}</td></tr>;
              })}</tbody>
            </table>
          </div>
          <p className="text-xs leading-5 text-slate-500">Intent is inferred from phrase wording; it is not a measured Search Console attribute. Target phrases are editorial targets, not verified search-volume estimates. Impressions, clicks, CTR and position are measured by Search Console for queries that actually showed UpMart. “Review page” is a simple prioritization signal for observed impressions with average position 5–20, not a rank guarantee. Google may omit low-volume queries. Use Google Ads Keyword Planner for market-wide volume.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-4"><h2 className="font-extrabold text-mart">Observed query opportunities</h2><p className="mt-1 text-xs text-slate-500">Top Search Console queries for UpMart; use these as editorial research inputs</p></div>
            {report.topQueries.length === 0
              ? <p className="p-5 text-sm text-slate-500">No query rows returned for this period.</p>
              : <table className="w-full min-w-[640px] text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="p-3">Observed query</th><th className="p-3">Clicks</th><th className="p-3">Impressions</th><th className="p-3">CTR</th><th className="p-3">Position</th></tr></thead><tbody>{report.topQueries.map((query) => <tr key={query.key} className="border-b border-slate-100 last:border-0"><td className="p-3">{query.key}</td><td className="p-3">{formatNumber(query.clicks)}</td><td className="p-3">{formatNumber(query.impressions)}</td><td className="p-3">{(query.ctr * 100).toFixed(2)}%</td><td className="p-3">{query.position.toFixed(1)}</td></tr>)}</tbody></table>}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 p-4"><div><h2 className="font-extrabold text-mart">Top organic landing pages</h2><p className="mt-1 text-xs text-slate-500">Actual Google Search Console page metrics</p></div><Link href="https://search.google.com/search-console" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">Open GSC <ExternalLink size={13} /></Link></div>
            {report.landingPages.length === 0
              ? <p className="p-5 text-sm text-slate-500">No page performance rows were returned for this period.</p>
              : <table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="p-3">Page</th><th className="p-3">Clicks</th><th className="p-3">Impressions</th><th className="p-3">CTR</th><th className="p-3">Position</th></tr></thead><tbody>{report.landingPages.map((page) => <tr key={page.key} className="border-b border-slate-100 last:border-0"><td className="max-w-[360px] truncate p-3">{page.key}</td><td className="p-3">{formatNumber(page.clicks)}</td><td className="p-3">{formatNumber(page.impressions)}</td><td className="p-3">{(page.ctr * 100).toFixed(2)}%</td><td className="p-3">{page.position.toFixed(1)}</td></tr>)}</tbody></table>}
          </div>
        </>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-mart">Competitor landscape (qualitative)</h2><p className="mt-2 text-sm leading-6 text-slate-600">Public listing pages reviewed show established inventory-first category pages at ikman.lk and riyasewana.com. Their visible listing depth makes inventory breadth and current, complete ads a practical gap to address. This is not a keyword ranking or backlink report.</p><div className="mt-3 flex flex-wrap gap-3 text-xs font-bold"><Link href="https://ikman.lk/si/ads/sri-lanka/cars" target="_blank" rel="noreferrer" className="text-amber-800">ikman.lk cars ↗</Link><Link href="https://riyasewana.com/search/cars" target="_blank" rel="noreferrer" className="text-amber-800">riyasewana.com cars ↗</Link><Link href="https://patpat.lk" target="_blank" rel="noreferrer" className="text-amber-800">patpat.lk ↗</Link></div></section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-mart">Search demand and visibility limits</h2><p className="mt-2 text-sm leading-6 text-slate-600">Search Console measures UpMart impressions and clicks, not market-wide volume or competitor rankings. This API view does not report Google&apos;s indexed-URL total; use the Search Console Pages report for index status. There is no rank tracker configured. Do not treat blank rows as zero demand: they mean no query rows were reported for this property and date range.</p></section>
    </div>
  </section>;
}
