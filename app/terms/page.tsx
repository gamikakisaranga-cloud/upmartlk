import type { Metadata } from 'next';
import { getCmsPage } from '@/lib/cms-content';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/terms', { title: 'Terms of use | UpMart.lk', description: 'Terms of use for the UpMart.lk classifieds marketplace.' });
export const dynamic = 'force-dynamic';

export default async function TermsPage() {
  const page = await getCmsPage('terms');
  return <div className="container-page max-w-3xl py-12">
    <p className="section-kicker">{page.eyebrow}</p>
    <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">{page.title}</h1>
    {page.intro && <p className="mt-4 text-sm leading-6 text-slate-500">{page.intro}</p>}
    <p className="mt-4 text-xs text-slate-400">Starter policy copy — review with a Sri Lankan legal professional before public launch.</p>
    <div className="mt-8 space-y-6 text-sm leading-7 text-slate-600">
      {page.sections.map((section) => <section key={section.heading}><h2 className="font-extrabold text-mart">{section.heading}</h2><p>{section.body}</p></section>)}
    </div>
  </div>;
}
