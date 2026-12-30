import { NextRequest, NextResponse } from 'next/server';
import { ALL_DISTRICTS } from '@/lib/locations';
import { escapeXml, getSiteUrl, absoluteUrl } from '@/lib/seo';
import { isDatabaseConfigured, queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

export const dynamic = 'force-dynamic';
const PAGE_SIZE = 45000;

function xml(entries: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;
}

export async function GET(_request: NextRequest, { params }: { params: { name: string } }) {
  const name = params.name;
  const base = getSiteUrl();

  if (name === 'static.xml') {
    const paths = ['/', '/terms', '/privacy', '/safety', '/guides'];
    const body = paths.map((path) => `<url><loc>${escapeXml(absoluteUrl(path))}</loc><changefreq>weekly</changefreq></url>`).join('');
    return new NextResponse(xml(body), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
  }

  if (name === 'categories.xml') {
    let body = '';
    if (isDatabaseConfigured()) {
      const categories = await queryRows<RowDataPacket & { slug: string; lastmod: Date; total: number }>(
        `SELECT c.slug,MAX(l.updated_at) AS lastmod,COUNT(*) AS total
         FROM categories c JOIN listings l ON l.category_id=c.id AND l.status='ACTIVE'
           AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
         WHERE c.is_active=TRUE GROUP BY c.id,c.slug HAVING COUNT(*)>=3 ORDER BY c.slug`,
      );
      const subcategories = await queryRows<RowDataPacket & { categorySlug: string; slug: string; lastmod: Date; total: number }>(
        `SELECT c.slug AS categorySlug,sc.slug,MAX(l.updated_at) AS lastmod,COUNT(*) AS total
         FROM subcategories sc JOIN categories c ON c.id=sc.category_id
         JOIN listings l ON l.subcategory_id=sc.id AND l.category_id=c.id AND l.status='ACTIVE'
           AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
         WHERE sc.is_active=TRUE AND c.is_active=TRUE
         GROUP BY c.slug,sc.id,sc.slug HAVING COUNT(*)>=3 ORDER BY c.slug,sc.slug`,
      );
      const paths = [
        ...categories.map((row) => ({ path: `/${encodeURIComponent(row.slug)}`, lastmod: row.lastmod })),
        ...subcategories.map((row) => ({
          path: row.categorySlug === 'vehicles' && row.slug === 'vans-buses'
            ? '/vans'
            : row.categorySlug === 'vehicles' && ['cars', 'motorcycles', 'three-wheelers', 'trucks'].includes(row.slug)
              ? `/${row.slug}`
              : `/${encodeURIComponent(row.categorySlug)}/${encodeURIComponent(row.slug)}`,
          lastmod: row.lastmod,
        })),
      ];
      const locationPages = await queryRows<RowDataPacket & { categorySlug: string; subcategorySlug: string; district: string; lastmod: Date }>(
        `SELECT c.slug AS categorySlug,sc.slug AS subcategorySlug,l.district,MAX(l.updated_at) AS lastmod
         FROM listings l JOIN categories c ON c.id=l.category_id
         JOIN subcategories sc ON sc.id=l.subcategory_id AND sc.category_id=c.id
         WHERE c.is_active=TRUE AND sc.is_active=TRUE AND l.status='ACTIVE'
           AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
         GROUP BY c.slug,sc.slug,l.district HAVING COUNT(*)>=3`,
      );
      const districtPages = await queryRows<RowDataPacket & { categorySlug: string; district: string; lastmod: Date }>(
        `SELECT c.slug AS categorySlug,l.district,MAX(l.updated_at) AS lastmod
         FROM listings l JOIN categories c ON c.id=l.category_id
         WHERE c.is_active=TRUE AND l.status='ACTIVE'
           AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
         GROUP BY c.slug,l.district HAVING COUNT(*)>=3`,
      );
      for (const row of districtPages) {
        paths.push({ path: `/${encodeURIComponent(row.categorySlug)}/${encodeURIComponent(row.district.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}`, lastmod: row.lastmod });
      }
      const vehicleLocationAliases: Record<string, string> = { cars: 'cars', 'vans-buses': 'vans', motorcycles: 'motorcycles', 'three-wheelers': 'three-wheelers', trucks: 'trucks' };
      for (const row of locationPages) {
        const categoryPath = vehicleLocationAliases[row.subcategorySlug];
        if (row.categorySlug !== 'vehicles' || !categoryPath) continue;
        paths.push({
          path: `/${encodeURIComponent(categoryPath)}/${encodeURIComponent(row.district.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}`,
          lastmod: row.lastmod,
        });
      }
      const vehicleMakes = await queryRows<RowDataPacket & { subcategorySlug: string; make: string; lastmod: Date }>(
        `SELECT sc.slug AS subcategorySlug,
          JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) AS make,
          MAX(l.updated_at) AS lastmod
         FROM listings l JOIN subcategories sc ON sc.id=l.subcategory_id
         JOIN categories c ON c.id=l.category_id AND c.slug='vehicles'
         WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
           AND JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) IS NOT NULL
         GROUP BY sc.slug,make HAVING COUNT(*)>=3`,
      );
      const vehicleModels = await queryRows<RowDataPacket & { subcategorySlug: string; make: string; model: string; lastmod: Date }>(
        `SELECT sc.slug AS subcategorySlug,
          JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) AS make,
          JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.model')) AS model,
          MAX(l.updated_at) AS lastmod
         FROM listings l JOIN subcategories sc ON sc.id=l.subcategory_id
         JOIN categories c ON c.id=l.category_id AND c.slug='vehicles'
         WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
           AND JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.make')) IS NOT NULL
           AND JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.model')) IS NOT NULL
         GROUP BY sc.slug,make,model HAVING COUNT(*)>=3`,
      );
      const vehicleAliases: Record<string, string> = { cars: 'cars', 'vans-buses': 'vans', motorcycles: 'motorcycles', 'three-wheelers': 'three-wheelers', trucks: 'trucks' };
      for (const row of vehicleMakes) {
        const categoryPath = vehicleAliases[row.subcategorySlug];
        if (!categoryPath || !row.make) continue;
        const makeSlug = row.make.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        paths.push({ path: `/${categoryPath}/${makeSlug}`, lastmod: row.lastmod });
      }
      for (const row of vehicleModels) {
        const categoryPath = vehicleAliases[row.subcategorySlug];
        if (!categoryPath || !row.make || !row.model) continue;
        const makeSlug = row.make.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const modelSlug = `${makeSlug}-${row.model.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
        paths.push({ path: `/${categoryPath}/${modelSlug}`, lastmod: row.lastmod });
      }
      for (const alias of ['used-cars', 'new-cars', 'electric-vehicles', 'suvs']) {
        const counts = await queryRows<RowDataPacket & { total: number; lastmod: Date }>(
          `SELECT COUNT(*) AS total,MAX(l.updated_at) AS lastmod FROM listings l
           JOIN subcategories sc ON sc.id=l.subcategory_id JOIN categories c ON c.id=l.category_id
           WHERE c.slug='vehicles' AND sc.slug='cars' AND l.status='ACTIVE'
             AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
             ${alias === 'used-cars' ? "AND l.item_condition='USED'"
               : alias === 'new-cars' ? "AND l.item_condition IN ('NEW','BRAND_NEW')"
                 : alias === 'electric-vehicles' ? "AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.fuel')))='electric'"
                   : "AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(l.dynamic_attributes,'$.vehicle_type')))='suv'"}`,
        );
        if (Number(counts[0]?.total ?? 0) >= 3 && counts[0]?.lastmod) {
          paths.push({
            path: ['electric-vehicles', 'suvs'].includes(alias) ? `/${alias}` : `/cars/${alias}`,
            lastmod: counts[0].lastmod,
          });
        }
      }
      body = paths.map((row) => `<url><loc>${escapeXml(`${base}${row.path}`)}</loc><lastmod>${new Date(row.lastmod).toISOString()}</lastmod><changefreq>daily</changefreq></url>`).join('');
    }
    return new NextResponse(xml(body), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
  }

  if (name === 'locations.xml') {
    let body = '';
    if (isDatabaseConfigured()) {
      const rows = await queryRows<RowDataPacket & { district: string; lastmod: Date }>(
        `SELECT district,MAX(updated_at) AS lastmod FROM listings
         WHERE status='ACTIVE' AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)
         GROUP BY district HAVING COUNT(*)>=3 ORDER BY district`,
      );
      body = rows.filter((row) => ALL_DISTRICTS.includes(row.district as (typeof ALL_DISTRICTS)[number]))
        .map((row) => {
          const slug = row.district.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          return `<url><loc>${escapeXml(`${base}/locations/${slug}`)}</loc><lastmod>${new Date(row.lastmod).toISOString()}</lastmod><changefreq>weekly</changefreq></url>`;
        }).join('');
    }
    return new NextResponse(xml(body), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
  }

  if (name === 'guides.xml') {
    let body = '';
    if (isDatabaseConfigured()) {
      const rows = await queryRows<RowDataPacket & { slug: string; updatedAt: Date }>(
        `SELECT slug, updated_at AS updatedAt FROM seo_articles
         WHERE status='PUBLISHED' ORDER BY updated_at DESC`,
      );
      body = rows.map((row) => `<url><loc>${escapeXml(`${base}/guides/${encodeURIComponent(row.slug)}`)}</loc><lastmod>${new Date(row.updatedAt).toISOString()}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>`).join('');
    }
    return new NextResponse(xml(body), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' } });
  }

  const listingMatch = /^listings-(\d+)\.xml$/.exec(name);
  if (listingMatch && isDatabaseConfigured()) {
  const page = Math.max(1, Number(listingMatch[1]));
    const offset = (page - 1) * PAGE_SIZE;
    const rows = await queryRows<RowDataPacket & { slug: string; updatedAt: Date }>(
      `SELECT l.slug, l.updated_at AS updatedAt FROM listings l
       WHERE l.status = 'ACTIVE' AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
       ORDER BY l.updated_at DESC,l.slug ASC LIMIT ? OFFSET ?`,
      [PAGE_SIZE, offset],
    );
    const body = rows.map((row) => `<url><loc>${escapeXml(`${base}/listings/${encodeURIComponent(row.slug)}`)}</loc><lastmod>${new Date(row.updatedAt).toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`).join('');
    return new NextResponse(xml(body), { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=900, stale-while-revalidate=3600' } });
  }

  return NextResponse.json({ error: 'Unknown sitemap.' }, { status: 404 });
}
