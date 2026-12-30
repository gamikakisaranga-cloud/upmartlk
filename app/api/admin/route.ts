import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveAdmin } from '@/lib/auth';
import { execute, queryRows, withTransaction } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const listingActionSchema = z.object({
  type: z.literal('listing'),
  id: z.string().regex(/^\d+$/).max(20),
  status: z.enum(['ACTIVE', 'PENDING', 'SOLD']),
});
const userActionSchema = z.object({
  type: z.literal('user'),
  id: z.string().regex(/^\d+$/).max(20),
  isActive: z.boolean().optional(),
  role: z.enum(['USER', 'ADMIN']).optional(),
});
const actionSchema = z.discriminatedUnion('type', [listingActionSchema, userActionSchema]).refine(
  (value) => value.type !== 'user' || value.isActive !== undefined || value.role !== undefined,
  'Choose a user change.',
);
const idSchema = z.string().regex(/^\d+$/).max(20);

export async function GET() {
  try {
    if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const [listings, users, stats, seoStats] = await Promise.all([
      queryRows(`SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.price, l.status,
          l.city, l.district, l.created_at AS createdAt, l.item_condition AS \`condition\`,
          c.name AS categoryName, c.slug AS categorySlug,
          u.full_name AS sellerName, u.email AS sellerEmail,
          (SELECT li.image_url FROM listing_images li WHERE li.listing_id = l.id
           ORDER BY li.is_cover DESC, li.display_order, li.id LIMIT 1) AS imageUrl
        FROM listings l JOIN categories c ON c.id = l.category_id JOIN users u ON u.id = l.user_id
        WHERE l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP
        ORDER BY CASE l.status WHEN 'PENDING' THEN 0 WHEN 'ACTIVE' THEN 1 ELSE 2 END, l.created_at DESC
        LIMIT 300`),
      queryRows(`SELECT CAST(id AS CHAR) AS id, full_name AS fullName, email,
          phone_number AS phoneNumber, role, is_active AS isActive,
          image_moderation_strikes AS imageModerationStrikes, created_at AS createdAt
        FROM users ORDER BY created_at DESC LIMIT 300`),
      queryRows(`SELECT (SELECT COUNT(*) FROM users) AS users,
          (SELECT COUNT(*) FROM listings WHERE status = 'ACTIVE' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)) AS activeListings,
          (SELECT COUNT(*) FROM listings WHERE status = 'PENDING' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)) AS pendingListings,
          (SELECT COUNT(*) FROM listings WHERE status = 'SOLD' AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)) AS soldListings`),
      queryRows(`SELECT
          (SELECT COUNT(*) FROM listings WHERE status='ACTIVE' AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP)) AS indexableListings,
          (SELECT COUNT(*) FROM listings l WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
            AND (l.description IS NULL OR CHAR_LENGTH(TRIM(l.description)) < 80)) AS missingDescriptions,
          (SELECT COUNT(*) FROM listings l WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
            AND NOT EXISTS (SELECT 1 FROM listing_images li WHERE li.listing_id=l.id)) AS missingImages,
          (SELECT COUNT(*) FROM listings l WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
            AND EXISTS (SELECT 1 FROM listing_images li WHERE li.listing_id=l.id AND (li.alt_text IS NULL OR TRIM(li.alt_text)=''))) AS missingAltText,
          (SELECT COUNT(*) FROM listings l WHERE l.status='ACTIVE' AND (l.expires_at IS NULL OR l.expires_at>CURRENT_TIMESTAMP)
            AND (l.city IS NULL OR TRIM(l.city)='' OR l.district IS NULL OR TRIM(l.district)='')) AS missingLocation,
          (SELECT COUNT(*) FROM categories WHERE is_active=TRUE) AS activeCategories,
          (SELECT COUNT(*) FROM seo_redirects WHERE is_active=TRUE) AS activeRedirects,
          (SELECT COUNT(*) FROM seo_articles WHERE status='PUBLISHED') AS publishedArticles`),
    ]);
    return NextResponse.json({
      listings: listings.map((row) => ({
        id: String(row.id), slug: row.slug, title: row.title,
        price: row.price == null ? null : Number(row.price), status: row.status,
        city: row.city, district: row.district, condition: row.condition,
        createdAt: new Date(row.createdAt).toISOString(),
        category: { name: row.categoryName, slug: row.categorySlug },
        sellerName: row.sellerName, sellerEmail: row.sellerEmail,
        images: row.imageUrl ? [{ url: row.imageUrl }] : [],
      })),
      users: users.map((row) => ({
        ...row, id: String(row.id), isActive: Boolean(row.isActive),
        imageModerationStrikes: Number(row.imageModerationStrikes ?? 0),
        createdAt: new Date(row.createdAt).toISOString(),
      })),
      stats: {
        users: Number(stats[0]?.users ?? 0),
        activeListings: Number(stats[0]?.activeListings ?? 0),
        pendingListings: Number(stats[0]?.pendingListings ?? 0),
        soldListings: Number(stats[0]?.soldListings ?? 0),
      },
      seo: {
        indexableListings: Number(seoStats[0]?.indexableListings ?? 0),
        missingDescriptions: Number(seoStats[0]?.missingDescriptions ?? 0),
        missingImages: Number(seoStats[0]?.missingImages ?? 0),
        missingAltText: Number(seoStats[0]?.missingAltText ?? 0),
        missingLocation: Number(seoStats[0]?.missingLocation ?? 0),
        activeCategories: Number(seoStats[0]?.activeCategories ?? 0),
        activeRedirects: Number(seoStats[0]?.activeRedirects ?? 0),
        publishedArticles: Number(seoStats[0]?.publishedArticles ?? 0),
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin failed', error);
    return NextResponse.json({ error: 'Unable to load administrator data.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getActiveAdmin();
  if (!admin) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const parsed = actionSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Choose a valid administrator action.' }, { status: 422 });
    const action = parsed.data;
    if (action.type === 'listing') {
      const result = await execute(
        'UPDATE listings SET status = ? WHERE id = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)',
        [action.status, action.id],
      );
      if (!result.affectedRows) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
      return NextResponse.json({ status: action.status });
    }
    if (action.id === admin.id) {
      return NextResponse.json({ error: 'You cannot change your own administrator account.' }, { status: 422 });
    }
    const updated = await withTransaction(async (connection) => {
      const [targetRows] = await connection.execute(
        'SELECT id, role, is_active AS isActive FROM users WHERE id = ? FOR UPDATE',
        [action.id],
      );
      const target = Array.isArray(targetRows) ? targetRows[0] as { role: string; isActive: number } | undefined : undefined;
      if (!target) return { missing: true };
      const willRemainAdmin = (action.role ?? target.role) === 'ADMIN' && (action.isActive ?? Boolean(target.isActive));
      if (!willRemainAdmin && target.role === 'ADMIN' && target.isActive) {
        const [adminRows] = await connection.execute(
          'SELECT id FROM users WHERE role = ? AND is_active = TRUE FOR UPDATE',
          ['ADMIN'],
        );
        if (Array.isArray(adminRows) && adminRows.length <= 1) return { lastAdmin: true };
      }
      await connection.execute(
        `UPDATE users SET role = ?, is_active = ?,
           image_moderation_strikes = CASE WHEN ? THEN 0 ELSE image_moderation_strikes END
         WHERE id = ?`,
        [
          action.role ?? target.role,
          action.isActive ?? Boolean(target.isActive),
          action.isActive === true,
          action.id,
        ],
      );
      return { missing: false };
    });
    if (updated.missing) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    if (updated.lastAdmin) return NextResponse.json({ error: 'The last active administrator cannot be demoted or disabled.' }, { status: 409 });
    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error('PATCH /api/admin failed', error);
    return NextResponse.json({ error: 'Unable to apply this administrator action.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
  try {
    const id = idSchema.safeParse(new URL(request.url).searchParams.get('listingId'));
    if (!id.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
    const result = await execute('DELETE FROM listings WHERE id = ?', [id.data]);
    if (!result.affectedRows) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/admin failed', error);
    return NextResponse.json({ error: 'Unable to remove this listing.' }, { status: 500 });
  }
}
