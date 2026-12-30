import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { RowDataPacket } from 'mysql2/promise';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import { absoluteUrl, canonicalMetadata, truncateMeta } from '@/lib/seo';

type Props = { params: { slug: string } };

async function loadGuide(slug: string) {
  if (!isDatabaseConfigured()) return null;
  const rows = await queryRows<RowDataPacket & { title: string; description: string; body: string; authorName: string | null; publishedAt: Date | null; updatedAt: Date }>(
    `SELECT title,description,body,author_name AS authorName,published_at AS publishedAt,updated_at AS updatedAt
     FROM seo_articles WHERE slug=? AND status='PUBLISHED' LIMIT 1`,
    [slug],
  );
  return rows[0] ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await loadGuide(params.slug);
  if (!guide) return canonicalMetadata(`/guides/${params.slug}`, { title: 'Guide not found', robots: { index: false, follow: false } });
  return canonicalMetadata(`/guides/${params.slug}`, { title: `${guide.title} | UpMart.lk`, description: truncateMeta(guide.description, 160), openGraph: { title: guide.title, description: guide.description, type: 'article', url: absoluteUrl(`/guides/${params.slug}`) } });
}

export default async function GuidePage({ params }: Props) {
  const guide = await loadGuide(params.slug);
  if (!guide) notFound();
  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    author: guide.authorName ? { '@type': 'Person', name: guide.authorName } : undefined,
    datePublished: guide.publishedAt ? new Date(guide.publishedAt).toISOString() : undefined,
    dateModified: new Date(guide.updatedAt).toISOString(),
    mainEntityOfPage: absoluteUrl(`/guides/${params.slug}`),
  };
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: absoluteUrl('/guides') },
      { '@type': 'ListItem', position: 3, name: guide.title, item: absoluteUrl(`/guides/${params.slug}`) },
    ],
  };
  return <article className="container-page max-w-3xl py-12">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, '\\u003c') }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c') }} />
    <nav aria-label="Breadcrumb" className="text-xs text-slate-500"><Link href="/">Home</Link><span className="mx-2">/</span><Link href="/guides">Guides</Link><span className="mx-2">/</span><span>{guide.title}</span></nav>
    <p className="section-kicker">UpMart guide</p>
    <h1 className="mt-2 text-3xl font-black tracking-[-.05em] text-mart sm:text-4xl">{guide.title}</h1>
    <p className="mt-4 text-base leading-7 text-slate-600">{guide.description}</p>
    <p className="mt-3 text-xs text-slate-500">{guide.authorName ? `By ${guide.authorName} · ` : ''}Published {guide.publishedAt ? new Date(guide.publishedAt).toLocaleDateString('en-LK') : 'date unavailable'} · Updated {new Date(guide.updatedAt).toLocaleDateString('en-LK')}</p>
    <div className="mt-8 whitespace-pre-line text-sm leading-8 text-slate-700">{guide.body}</div>
  </article>;
}
