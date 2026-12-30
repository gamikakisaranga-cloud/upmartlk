import type { Metadata } from 'next';
import { getCmsPage } from '@/lib/cms-content';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/privacy', { title: 'Privacy policy | UpMart.lk', description: 'Learn how UpMart.lk handles account and listing information.' });
export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const page = await getCmsPage('privacy');
  return <div className="container-page max-w-3xl py-12">
    <p className="section-kicker">{page.eyebrow}</p>
    <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart">{page.title}</h1>
    {page.intro && <p className="mt-4 text-sm leading-6 text-slate-500">{page.intro}</p>}
    <p className="mt-4 text-xs text-slate-400">Starter policy copy — customise data retention, hosting, and legal requirements before launch.</p>
    <div className="mt-8 space-y-6 text-sm leading-7 text-slate-600">
      {page.sections.map((section) => <section key={section.heading}><h2 className="font-extrabold text-mart">{section.heading}</h2><p>{section.body}</p></section>)}
    </div>
  </div>;
}
