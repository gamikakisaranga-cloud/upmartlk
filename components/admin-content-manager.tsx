'use client';

import { useEffect, useState } from 'react';
import { FileText, LoaderCircle, Plus, Save, Tags, Trash2 } from 'lucide-react';

type CmsSection = { heading: string; body: string };
type CmsPage = { slug: 'terms' | 'privacy' | 'safety'; title: string; eyebrow: string; intro: string; sections: CmsSection[]; updatedAt: string };
type CmsCategory = { id: string; name: string; slug: string; description: string | null; displayOrder: number; isActive: boolean };
type CmsData = { pages: CmsPage[]; categories: CmsCategory[] };
type ContentTab = 'pages' | 'categories';

const pageNames: Record<CmsPage['slug'], string> = { terms: 'Terms of use', privacy: 'Privacy policy', safety: 'Safety guide' };

export function AdminContentManager() {
  const [data, setData] = useState<CmsData | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<CmsPage['slug']>('terms');
  const [tab, setTab] = useState<ContentTab>('pages');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/content', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load CMS content.');
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load CMS content.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const page = data?.pages.find((entry) => entry.slug === selectedSlug);

  function updatePage(change: Partial<CmsPage>) {
    setData((current) => current ? {
      ...current,
      pages: current.pages.map((entry) => entry.slug === selectedSlug ? { ...entry, ...change } : entry),
    } : current);
    setNotice('');
  }

  function updateCategory(categoryId: string, change: Partial<CmsCategory>) {
    setData((current) => current ? {
      ...current,
      categories: current.categories.map((category) => category.id === categoryId ? { ...category, ...change } : category),
    } : current);
    setNotice('');
  }

  async function save(payload: Record<string, unknown>, key: string) {
    setSaving(key);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/content', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to save CMS changes.');
      setNotice('Changes saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save CMS changes.');
    } finally {
      setSaving('');
    }
  }

  if (loading) return <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading CMS content…</div>;
  if (!data) return <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error || 'CMS content is unavailable.'}</p>;

  return <section className="mt-5">
    <div className="flex flex-wrap gap-2 border-b border-slate-200">
      <button onClick={() => setTab('pages')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'pages' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><FileText size={16} /> Site pages</button>
      <button onClick={() => setTab('categories')} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold ${tab === 'categories' ? 'border-brand text-mart' : 'border-transparent text-slate-500'}`}><Tags size={16} /> Categories ({data.categories.length})</button>
    </div>
    {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

    {tab === 'pages' && <div className="mt-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-black text-mart">Edit site pages</h2><p className="mt-1 text-sm text-slate-500">Text is rendered safely; HTML and scripts are not accepted.</p></div>
        <select aria-label="Select page" className="input-base w-auto py-2" value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value as CmsPage['slug'])}>
          {Object.entries(pageNames).map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
        </select>
      </div>
      {page ? <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <label className="block"><span className="label-base">Page heading</span><input className="input-base" maxLength={180} value={page.title} onChange={(event) => updatePage({ title: event.target.value })} /></label>
        <label className="block"><span className="label-base">Eyebrow</span><input className="input-base" maxLength={100} value={page.eyebrow} onChange={(event) => updatePage({ eyebrow: event.target.value })} /></label>
        <label className="block"><span className="label-base">Introduction</span><textarea className="input-base min-h-24 resize-y" maxLength={5000} value={page.intro} onChange={(event) => updatePage({ intro: event.target.value })} /></label>
        <div className="space-y-4">
          <div className="flex items-center justify-between"><h3 className="font-extrabold text-mart">Sections</h3><button className="btn-secondary px-3 py-2 text-sm" onClick={() => updatePage({ sections: [...page.sections, { heading: '', body: '' }] })}><Plus size={15} /> Add section</button></div>
          {page.sections.map((section, index) => <fieldset key={`${page.slug}-${index}`} className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-xs font-bold text-slate-500">Section {index + 1}</legend>
            <label className="block"><span className="label-base">Heading</span><input className="input-base" maxLength={180} value={section.heading} onChange={(event) => updatePage({ sections: page.sections.map((entry, itemIndex) => itemIndex === index ? { ...entry, heading: event.target.value } : entry) })} /></label>
            <label className="block"><span className="label-base">Text</span><textarea className="input-base min-h-24 resize-y" maxLength={5000} value={section.body} onChange={(event) => updatePage({ sections: page.sections.map((entry, itemIndex) => itemIndex === index ? { ...entry, body: event.target.value } : entry) })} /></label>
            <button type="button" disabled={page.sections.length <= 1} className="inline-flex w-fit items-center gap-2 text-xs font-bold text-rose-700 disabled:opacity-40" onClick={() => updatePage({ sections: page.sections.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 size={14} /> Remove section</button>
          </fieldset>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><span className="text-xs text-slate-500">Public URL: /{page.slug}</span><button className="btn-primary" disabled={saving === `page-${page.slug}`} onClick={() => void save({ type: 'page', slug: page.slug, title: page.title, eyebrow: page.eyebrow, intro: page.intro, sections: page.sections }, `page-${page.slug}`)}>{saving === `page-${page.slug}` ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />} Save page</button></div>
      </div> : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Page content is missing. Run the database setup command to apply the CMS migration.</p>}
    </div>}

    {tab === 'categories' && <div className="mt-5">
      <div className="mb-5"><h2 className="text-xl font-black text-mart">Manage marketplace categories</h2><p className="mt-1 text-sm text-slate-500">Edit names and descriptions, change ordering, or hide categories from visitors. Existing ads remain intact.</p></div>
      <div className="space-y-3">{data.categories.map((category) => <article key={category.id} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 lg:grid-cols-[1fr_1.5fr_auto_auto_auto] lg:items-end">
        <label className="block"><span className="label-base">Category name</span><input className="input-base" maxLength={100} value={category.name} onChange={(event) => updateCategory(category.id, { name: event.target.value })} /></label>
        <label className="block"><span className="label-base">Description</span><input className="input-base" maxLength={500} value={category.description ?? ''} onChange={(event) => updateCategory(category.id, { description: event.target.value })} /></label>
        <label className="block"><span className="label-base">Display order</span><input className="input-base w-24" type="number" min={0} max={10000} value={category.displayOrder} onChange={(event) => updateCategory(category.id, { displayOrder: Number(event.target.value) })} /></label>
        <label className="flex min-h-12 items-center gap-2 text-sm font-bold text-slate-700"><input type="checkbox" checked={category.isActive} onChange={(event) => updateCategory(category.id, { isActive: event.target.checked })} /> Visible</label>
        <button className="btn-secondary" disabled={saving === `category-${category.id}`} onClick={() => void save({ type: 'category', id: category.id, name: category.name, description: category.description ?? '', displayOrder: category.displayOrder, isActive: category.isActive }, `category-${category.id}`)}>{saving === `category-${category.id}` ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />} Save</button>
        <p className="text-xs text-slate-400 lg:col-span-5">URL slug: {category.slug}</p>
      </article>)}</div>
    </div>}
  </section>;
}
