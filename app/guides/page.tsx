import type { Metadata } from 'next';
import Link from 'next/link';
import type { RowDataPacket } from 'mysql2/promise';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import { canonicalMetadata } from '@/lib/seo';

export const metadata: Metadata = canonicalMetadata('/guides', { title: 'Marketplace Guides | UpMart.lk', description: 'Buying, selling and local marketplace guides for Sri Lanka.' });

export default async function GuidesPage() {
  let guides: (RowDataPacket & { slug: string; title: string; description: string })[] = [];
  if (isDatabaseConfigured()) {
    guides = await queryRows(`SELECT slug,title,description FROM seo_articles WHERE status='PUBLISHED' ORDER BY published_at DESC, updated_at DESC`);
  }
  return <div className="container-page py-10 sm:py-14">
    <p className="section-kicker">Learn before you buy or sell</p>
    <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">Marketplace guides</h1>
    {guides.length === 0
      ? <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No published guides yet.</p>
      : <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{guides.map((guide) => <Link key={guide.slug} href={`/guides/${guide.slug}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_14px_rgba(30,35,42,.025)]"><h2 className="font-extrabold text-mart">{guide.title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{guide.description}</p></Link>)}</div>}
  </div>;
}
