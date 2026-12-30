import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { getCmsPage } from '@/lib/cms-content';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/safety', { title: 'Safety guide | UpMart.lk', description: 'Tips for buying and selling safely on UpMart.lk.' });
export const dynamic = 'force-dynamic';

export default async function SafetyPage() {
  const page = await getCmsPage('safety');
  return <div className="container-page max-w-4xl py-12">
    <p className="section-kicker">{page.eyebrow}</p>
    <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">{page.title}</h1>
    {page.intro && <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500">{page.intro}</p>}
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      {page.sections.map((section) => <article key={section.heading} className="rounded-2xl border border-slate-200 bg-white p-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck size={21} /></span>
        <h2 className="mt-4 text-base font-extrabold text-mart">{section.heading}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{section.body}</p>
      </article>)}
    </div>
  </div>;
}
