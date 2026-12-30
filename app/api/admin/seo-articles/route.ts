import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveAdmin } from '@/lib/auth';
import { execute, queryRows } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const articleSchema = z.object({
  slug: z.string().trim().min(3).max(220).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(10).max(180),
  description: z.string().trim().min(30).max(320),
  body: z.string().trim().min(100).max(60000),
  authorName: z.string().trim().max(150).nullable().optional(),
  categorySlug: z.string().trim().max(120).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
});

function isDuplicateSlugError(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}

export async function GET(request: NextRequest) {
  if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const id = request.nextUrl.searchParams.get('id');
    if (id) {
      if (!/^\d{1,20}$/.test(id)) return NextResponse.json({ error: 'A valid article ID is required.' }, { status: 422 });
      const article = await queryRows(
        `SELECT CAST(id AS CHAR) AS id,slug,title,description,body,author_name AS authorName,
          category_slug AS categorySlug,status,published_at AS publishedAt,updated_at AS updatedAt
         FROM seo_articles WHERE id=? LIMIT 1`,
        [id],
      );
      if (!article[0]) return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
      return NextResponse.json({ article: article[0] }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const articles = await queryRows(
      `SELECT CAST(id AS CHAR) AS id,slug,title,description,author_name AS authorName,
        category_slug AS categorySlug,status,published_at AS publishedAt,updated_at AS updatedAt
       FROM seo_articles ORDER BY updated_at DESC LIMIT 200`,
    );
    return NextResponse.json({ articles }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin/seo-articles failed', error);
    return NextResponse.json({ error: 'Unable to load editorial articles.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const parsed = articleSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter valid article content. Drafts need an original title, summary and article body.' }, { status: 422 });
    const article = parsed.data;
    await execute(
      `INSERT INTO seo_articles (slug,title,description,body,author_name,category_slug,status,published_at)
       VALUES (?,?,?,?,?,?,?,IF(?='PUBLISHED',CURRENT_TIMESTAMP,NULL))`,
      [article.slug, article.title, article.description, article.body, article.authorName ?? null, article.categorySlug ?? null, article.status, article.status],
    );
    return NextResponse.json({ created: true }, { status: 201 });
  } catch (error) {
    console.error('POST /api/admin/seo-articles failed', error);
    if (isDuplicateSlugError(error)) return NextResponse.json({ error: 'An article already uses that URL slug.' }, { status: 409 });
    return NextResponse.json({ error: 'Unable to save this article. Check that the slug is unique.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json() as { id?: unknown; status?: unknown; article?: unknown };
    if (typeof body.id !== 'string' || !/^\d{1,20}$/.test(body.id)) {
      return NextResponse.json({ error: 'A valid article ID is required.' }, { status: 422 });
    }
    if (body.status === 'ARCHIVED' || body.status === 'DRAFT') {
      const result = await execute(
        'UPDATE seo_articles SET status=?,published_at=IF(?=\'PUBLISHED\',COALESCE(published_at,CURRENT_TIMESTAMP),NULL) WHERE id=?',
        [body.status, body.status, body.id],
      );
      if (!result.affectedRows) {
        const existing = await queryRows('SELECT id FROM seo_articles WHERE id=? LIMIT 1', [body.id]);
        if (!existing.length) return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
      }
      return NextResponse.json({ updated: true });
    }
    const parsed = articleSchema.safeParse(body.article);
    if (!parsed.success) return NextResponse.json({ error: 'Enter valid article content before publishing.' }, { status: 422 });
    const article = parsed.data;
    const result = await execute(
      `UPDATE seo_articles SET slug=?,title=?,description=?,body=?,author_name=?,category_slug=?,status=?,
        published_at=IF(?='PUBLISHED',COALESCE(published_at,CURRENT_TIMESTAMP),NULL) WHERE id=?`,
      [article.slug, article.title, article.description, article.body, article.authorName ?? null, article.categorySlug ?? null, article.status, article.status, body.id],
    );
    if (!result.affectedRows) {
      const existing = await queryRows('SELECT id FROM seo_articles WHERE id=? LIMIT 1', [body.id]);
      if (!existing.length) return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
    }
    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error('PATCH /api/admin/seo-articles failed', error);
    if (isDuplicateSlugError(error)) return NextResponse.json({ error: 'An article already uses that URL slug.' }, { status: 409 });
    return NextResponse.json({ error: 'Unable to update this article. Check that the slug is unique.' }, { status: 500 });
  }
}
