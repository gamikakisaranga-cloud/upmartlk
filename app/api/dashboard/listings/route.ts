import { NextResponse } from 'next/server';
import { getActiveUser } from '@/lib/auth';
import { queryRows } from '@/lib/mysql';
import { calculateListingSeoScore } from '@/lib/seo-score';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view your dashboard.' }, { status: 401 });
    const rows = await queryRows(`SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.description, l.price,
        CAST(l.category_id AS CHAR) AS categoryId, CAST(l.subcategory_id AS CHAR) AS subcategoryId,
        l.dynamic_attributes AS attributes,
        l.city, l.district, l.status, l.item_condition AS \`condition\`, l.created_at AS createdAt,
        c.name AS categoryName, c.slug AS categorySlug,
        (SELECT COUNT(*) FROM listing_images li WHERE li.listing_id=l.id) AS imageCount,
        (SELECT COUNT(*) FROM listing_images li WHERE li.listing_id=l.id
         AND (li.alt_text IS NULL OR TRIM(li.alt_text)='')) AS missingAltCount,
        (SELECT li.image_url FROM listing_images li WHERE li.listing_id = l.id
         ORDER BY li.is_cover DESC, li.display_order, li.id LIMIT 1) AS imageUrl
      FROM listings l JOIN categories c ON c.id = l.category_id
      WHERE l.user_id = ? AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
      ORDER BY l.created_at DESC`, [user.id]);
    return NextResponse.json({
      data: rows.map((row) => {
        let attributes = row.attributes;
        if (typeof attributes === 'string') {
          try { attributes = JSON.parse(attributes); } catch { attributes = {}; }
        }
        const seo = calculateListingSeoScore({
          title: row.title, description: row.description, price: row.price == null ? null : Number(row.price),
          city: row.city, district: row.district, categoryId: row.categoryId, subcategoryId: row.subcategoryId,
          imageCount: Number(row.imageCount), missingAltCount: Number(row.missingAltCount), attributes,
        });
        return {
        id: String(row.id), slug: row.slug, title: row.title,
        price: row.price == null ? null : Number(row.price), city: row.city,
        district: row.district, status: row.status, condition: row.condition,
        createdAt: new Date(row.createdAt).toISOString(),
        category: { name: row.categoryName, slug: row.categorySlug },
        images: row.imageUrl ? [{ url: row.imageUrl }] : [],
        seo,
      };
      }),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/dashboard/listings failed', error);
    return NextResponse.json({ error: 'Unable to load your listings.' }, { status: 500 });
  }
}
