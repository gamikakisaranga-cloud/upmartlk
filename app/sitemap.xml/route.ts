import { NextResponse } from 'next/server';
import { getSiteUrl } from '@/lib/seo';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

export const dynamic = 'force-dynamic';

export async function GET() {
  const base = getSiteUrl();
  const files = ['static.xml', 'categories.xml', 'locations.xml', 'guides.xml'];
  if (isDatabaseConfigured()) {
    const counts = await queryRows<RowDataPacket & { total: number }>(
      `SELECT COUNT(*) AS total FROM listings
       WHERE status='ACTIVE' AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)`,
    );
    const pages = Math.ceil(Number(counts[0]?.total ?? 0) / 45000);
    for (let page = 1; page <= pages; page += 1) files.push(`listings-${page}.xml`);
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files.map((file) => `<sitemap><loc>${base}/sitemaps/${file}</loc></sitemap>`).join('')}</sitemapindex>`;
  return new NextResponse(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
}
