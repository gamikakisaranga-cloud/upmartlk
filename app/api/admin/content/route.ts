import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveAdmin } from '@/lib/auth';
import { execute, queryRows } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const sectionSchema = z.object({
  heading: z.string().trim().min(1).max(180),
  body: z.string().trim().min(1).max(5000),
});
const pageSchema = z.object({
  type: z.literal('page'),
  slug: z.enum(['terms', 'privacy', 'safety']),
  title: z.string().trim().min(1).max(180),
  eyebrow: z.string().trim().min(1).max(100),
  intro: z.string().trim().max(5000),
  sections: z.array(sectionSchema).min(1).max(30),
});
const categorySchema = z.object({
  type: z.literal('category'),
  id: z.string().regex(/^\d+$/).max(20),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  displayOrder: z.number().int().min(0).max(10000),
  isActive: z.boolean(),
});
const updateSchema = z.discriminatedUnion('type', [pageSchema, categorySchema]);

export async function GET() {
  try {
    if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const [pages, categories] = await Promise.all([
      queryRows(`SELECT slug, title, eyebrow, intro, sections, updated_at AS updatedAt
        FROM cms_pages ORDER BY slug`),
      queryRows(`SELECT CAST(id AS CHAR) AS id, name, slug, description, display_order AS displayOrder,
          is_active AS isActive FROM categories ORDER BY display_order, name`),
    ]);
    return NextResponse.json({
      pages: pages.map((page) => ({
        ...page,
        sections: typeof page.sections === 'string' ? JSON.parse(page.sections) : page.sections,
        updatedAt: new Date(page.updatedAt).toISOString(),
      })),
      categories: categories.map((category) => ({ ...category, id: String(category.id), isActive: Boolean(category.isActive) })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin/content failed', error);
    return NextResponse.json({ error: 'Unable to load CMS content.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter valid CMS content.' }, { status: 422 });
    const update = parsed.data;
    if (update.type === 'page') {
      const result = await execute(
        'UPDATE cms_pages SET title = ?, eyebrow = ?, intro = ?, sections = ? WHERE slug = ?',
        [update.title, update.eyebrow, update.intro, JSON.stringify(update.sections), update.slug],
      );
      if (!result.affectedRows) {
        const rows = await queryRows('SELECT slug FROM cms_pages WHERE slug = ? LIMIT 1', [update.slug]);
        if (!rows.length) return NextResponse.json({ error: 'CMS page not found. Run npm run db:setup.' }, { status: 404 });
      }
      return NextResponse.json({ saved: true });
    }

    const result = await execute(
      'UPDATE categories SET name = ?, description = ?, display_order = ?, is_active = ? WHERE id = ?',
      [update.name, update.description || null, update.displayOrder, update.isActive, update.id],
    );
    if (!result.affectedRows) {
      const rows = await queryRows('SELECT id FROM categories WHERE id = ? LIMIT 1', [update.id]);
      if (!rows.length) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error('PATCH /api/admin/content failed', error);
    return NextResponse.json({ error: 'Unable to save CMS changes.' }, { status: 500 });
  }
}
