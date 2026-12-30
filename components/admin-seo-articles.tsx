'use client';

import { useCallback, useEffect, useState } from 'react';

type Article = {
  id: string;
  slug: string;
  title: string;
  description: string;
  body?: string;
  authorName: string | null;
  categorySlug: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string | null;
  updatedAt: string;
};

type DraftForm = {
  slug: string;
  title: string;
  description: string;
  body: string;
  authorName: string;
  categorySlug: string;
  status: 'DRAFT' | 'PUBLISHED';
};

const ideas = [
  'Best Used Cars to Buy in Sri Lanka',
  'Used Van Buying Guide in Sri Lanka',
  'Toyota Aqua Buying Guide',
  'How to Buy a Used Vehicle Safely in Sri Lanka',
  'Best Motorcycles for Daily Use in Sri Lanka',
  'How to Find Affordable Land in Sri Lanka',
];

const emptyForm: DraftForm = { slug: '', title: '', description: '', body: '', authorName: '', categorySlug: '', status: 'DRAFT' };

function toSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function AdminSeoArticles() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [form, setForm] = useState<DraftForm>(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadArticles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/seo-articles', { cache: 'no-store' });
      const result = await response.json() as { articles?: Article[]; error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to load editorial articles.');
      setArticles(result.articles ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load editorial articles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadArticles(); }, [loadArticles]);

  async function save(status: DraftForm['status']) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...form,
        slug: form.slug || toSlug(form.title),
        status,
        authorName: form.authorName || null,
        categorySlug: form.categorySlug || null,
      };
      const response = await fetch('/api/admin/seo-articles', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, article: payload } : payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to save article.');
      setNotice(status === 'PUBLISHED' ? 'Article published.' : 'Draft saved.');
      setForm(emptyForm);
      setEditingId('');
      await loadArticles();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save article.');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(article: Article, status: 'DRAFT' | 'ARCHIVED') {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/seo-articles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: article.id, status }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update article status.');
      await loadArticles();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update article status.');
    } finally {
      setBusy(false);
    }
  }

  async function edit(article: Article) {
    setError('');
    try {
      const response = await fetch(`/api/admin/seo-articles?id=${encodeURIComponent(article.id)}`, { cache: 'no-store' });
      const result = await response.json() as { article?: Article; error?: string };
      if (!response.ok || !result.article) throw new Error(result.error ?? 'Unable to load article content.');
      const full = result.article;
      setEditingId(full.id);
      setForm({
        slug: full.slug,
        title: full.title,
        description: full.description,
        body: full.body ?? '',
        authorName: full.authorName ?? '',
        categorySlug: full.categorySlug ?? '',
        status: full.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load article content.');
    }
  }

  return <section className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-extrabold text-mart">Editorial review queue</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">Topics are suggestions, not keyword-volume research. Draft useful, original content and review its facts and sourcing before publishing.</p>
      <div className="mt-4 flex flex-wrap gap-2">{ideas.map((idea) => <button key={idea} type="button" onClick={() => { setForm((current) => ({ ...current, title: idea, slug: toSlug(idea) })); setError(''); }} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-bold text-slate-700 hover:border-amber-300">{idea}</button>)}</div>
      {loading ? <p className="mt-5 text-sm text-slate-500">Loading editorial queue…</p> : <div className="mt-5 space-y-3">
        {articles.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">No drafts or published guides yet.</p>}
        {articles.map((article) => <article key={article.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
          <div className="min-w-0"><p className="truncate font-bold text-mart">{article.title}</p><p className="mt-1 text-xs text-slate-500">{article.status} · Updated {new Date(article.updatedAt).toLocaleDateString()}</p></div>
          <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void edit(article)} className="btn-secondary px-3 py-2 text-xs">Edit</button>{article.status !== 'ARCHIVED' && <button type="button" disabled={busy} onClick={() => void changeStatus(article, article.status === 'PUBLISHED' ? 'DRAFT' : 'ARCHIVED')} className="btn-secondary px-3 py-2 text-xs">{article.status === 'PUBLISHED' ? 'Unpublish' : 'Archive'}</button>}</div>
        </article>)}
      </div>}
    </div>
    <form onSubmit={(event) => { event.preventDefault(); void save('DRAFT'); }} className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-extrabold text-mart">{editingId ? 'Edit article' : 'Create article draft'}</h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">Publishing requires a written article body and human editorial review. Content is rendered as plain text, not user HTML.</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
      <label className="mt-4 block text-xs font-bold text-slate-600">Title<input required minLength={10} maxLength={180} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value, slug: current.slug || toSlug(event.target.value) }))} className="input-base mt-1" /></label>
      <label className="mt-3 block text-xs font-bold text-slate-600">URL slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={form.slug} onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))} className="input-base mt-1" /></label>
      <label className="mt-3 block text-xs font-bold text-slate-600">Search summary<input required minLength={30} maxLength={320} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="input-base mt-1" /></label>
      <label className="mt-3 block text-xs font-bold text-slate-600">Author name<input maxLength={150} value={form.authorName} onChange={(event) => setForm((current) => ({ ...current, authorName: event.target.value }))} className="input-base mt-1" /></label>
      <label className="mt-3 block text-xs font-bold text-slate-600">Article body (plain text)<textarea required minLength={100} maxLength={60000} rows={10} value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} className="input-base mt-1" /></label>
      <div className="mt-4 flex flex-wrap gap-2"><button type="submit" disabled={busy} className="btn-secondary">{busy ? 'Saving…' : 'Save draft'}</button><button type="button" disabled={busy || form.body.trim().length < 100} onClick={() => void save('PUBLISHED')} className="btn-primary">Publish after review</button>{editingId && <button type="button" onClick={() => { setEditingId(''); setForm(emptyForm); setError(''); }} className="btn-secondary">Cancel</button>}</div>
    </form>
  </section>;
}
