import { NextRequest, NextResponse } from 'next/server';
import { queryRows } from '@/lib/mysql';
import { searchTokenRegex, tokenizeSearchQuery } from '@/lib/search';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const rawQuery = request.nextUrl.searchParams.get('q')?.trim() ?? '';
  const q = rawQuery.slice(0, 80);
  if (q.length < 2) return NextResponse.json({ data: [] });
  const tokens = tokenizeSearchQuery(q);
  if (tokens.length === 0) return NextResponse.json({ data: [] });
  const tokenMatch = (column: string) => tokens.map(() => `${column} REGEXP ?`).join(' AND ');
  const tokenPatterns = tokens.map(searchTokenRegex);
  const escaped = q.replace(/[\\%_]/g, '\\$&');
  const prefix = `${escaped}%`;
  try {
    const [listings, categories, subcategories] = await Promise.all([
      queryRows(`SELECT l.title, l.slug, c.slug AS categorySlug, sc.slug AS subcategorySlug
        FROM listings l JOIN categories c ON c.id = l.category_id
        JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
        WHERE l.status = 'ACTIVE' AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
          AND (${tokens.map(() => `(l.title REGEXP ? OR l.description REGEXP ? OR c.name REGEXP ? OR sc.name REGEXP ?
            OR EXISTS (SELECT 1 FROM listing_attribute_values av
              WHERE av.listing_id = l.id AND av.text_value REGEXP ?))`).join(' AND ')})
        ORDER BY CASE WHEN l.title LIKE ? ESCAPE '\\\\' THEN 0 ELSE 1 END,
          CASE WHEN c.name REGEXP ? OR sc.name REGEXP ? THEN 0 ELSE 1 END,
          l.created_at DESC, l.id DESC LIMIT 5`,
      [...tokens.flatMap((_, index) => {
        const pattern = tokenPatterns[index];
        return [pattern, pattern, pattern, pattern, pattern];
      }), prefix, ...tokenPatterns.slice(0, 1), ...tokenPatterns.slice(0, 1)]),
      queryRows(`SELECT name, slug FROM categories WHERE is_active = TRUE AND (${tokenMatch('name')})
        ORDER BY name LIMIT 4`, tokenPatterns),
      queryRows(`SELECT sc.name, sc.slug, c.name AS categoryName, c.slug AS categorySlug
        FROM subcategories sc JOIN categories c ON c.id = sc.category_id
        WHERE sc.is_active = TRUE AND c.is_active = TRUE AND (${tokenMatch('sc.name')})
        ORDER BY c.display_order, sc.display_order LIMIT 5`, tokenPatterns),
    ]);
    const data = [
      ...categories.map((row) => ({ kind: 'category', label: row.name, category: row.slug })),
      ...subcategories.map((row) => ({ kind: 'subcategory', label: row.name, category: row.categorySlug, subcategory: row.slug, parent: row.categoryName })),
      ...listings.map((row) => ({ kind: 'listing', label: row.title, href: `/listings/${row.slug}` })),
    ].slice(0, 10);
    return NextResponse.json({ data }, { headers: { 'Cache-Control': 'private, max-age=15' } });
  } catch (error) {
    console.error('GET /api/listings/suggestions failed', error);
    return NextResponse.json({ error: 'Unable to load search suggestions.' }, { status: 500 });
  }
}
