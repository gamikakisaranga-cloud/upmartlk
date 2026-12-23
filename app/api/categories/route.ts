import { NextResponse } from 'next/server';
import { queryRows } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [categories, subcategories, counts] = await Promise.all([
      queryRows(`SELECT CAST(id AS CHAR) AS id, name, slug, description, icon, display_order AS sortOrder
        FROM categories WHERE is_active = TRUE ORDER BY display_order, name`),
      queryRows(`SELECT CAST(id AS CHAR) AS id, CAST(category_id AS CHAR) AS categoryId, name, slug,
          attribute_schema AS attributeSchema, display_order AS sortOrder
        FROM subcategories WHERE is_active = TRUE ORDER BY display_order, name`),
      queryRows(`SELECT category_id AS categoryId, COUNT(*) AS listingCount FROM listings
        WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
        GROUP BY category_id`),
    ]);
    const countByCategory = new Map(counts.map((row) => [String(row.categoryId), Number(row.listingCount)]));
    const data = categories.map((category) => ({
      ...category,
      subcategories: subcategories.filter((subcategory) => String(subcategory.categoryId) === String(category.id)),
      _count: { listings: countByCategory.get(String(category.id)) ?? 0 },
    }));
    return NextResponse.json({ data }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } });
  } catch (error) {
    console.error('GET /api/categories failed', error);
    return NextResponse.json({ error: 'Unable to load categories.' }, { status: 500 });
  }
}
