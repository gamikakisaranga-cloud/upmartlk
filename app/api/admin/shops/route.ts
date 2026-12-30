import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveAdmin } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';
import { parseShopHours } from '@/lib/member-shop';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  shopId: z.string().regex(/^\d+$/).max(20),
  status: z.enum(['PUBLISHED', 'REJECTED']),
});

export async function GET() {
  try {
    if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const rows = await queryRows(`SELECT CAST(s.id AS CHAR) AS id, CAST(s.user_id AS CHAR) AS userId,
        s.slug, s.name, s.description, s.location, s.contact_phone AS contactPhone,
        s.whatsapp_number AS whatsappNumber, s.logo_url AS logoUrl, s.cover_url AS coverUrl,
        s.opening_hours AS openingHours, s.created_at AS createdAt,
        u.full_name AS ownerName, u.email AS ownerEmail
      FROM member_shops s
      JOIN users u ON u.id = s.user_id AND u.is_active = TRUE
      JOIN membership_requests m ON m.user_id = s.user_id AND m.status = 'APPROVED'
      WHERE s.status = 'PENDING'
      ORDER BY s.created_at ASC LIMIT 200`);
    return NextResponse.json({
      shops: rows.map((row) => ({
        ...row,
        id: String(row.id),
        userId: String(row.userId),
        openingHours: parseShopHours(row.openingHours),
        createdAt: new Date(row.createdAt).toISOString(),
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin/shops failed', error);
    return NextResponse.json({ error: 'Unable to load shops awaiting review.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await getActiveAdmin();
    if (!admin) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const parsed = reviewSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Choose a valid shop review decision.' }, { status: 422 });

    const result = await withTransaction(async (connection) => {
      const [shopRows] = await connection.execute(
        'SELECT user_id AS userId, status FROM member_shops WHERE id = ? FOR UPDATE',
        [parsed.data.shopId],
      );
      const shop = Array.isArray(shopRows) ? shopRows[0] as { userId: string; status: string } | undefined : undefined;
      if (!shop) return 'MISSING';
      if (String(shop.userId) === admin.id) return 'SELF';
      if (shop.status !== 'PENDING') return 'REVIEWED';

      const [membershipRows] = await connection.execute(
        `SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1`,
        [shop.userId],
      );
      const membership = Array.isArray(membershipRows) ? membershipRows[0] as { status: string } | undefined : undefined;
      if (membership?.status !== 'APPROVED') return 'NOT_MEMBER';

      await connection.execute(
        `UPDATE member_shops SET status = ?, rejection_reason = ?, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ?
         WHERE id = ?`,
        [parsed.data.status, parsed.data.status === 'REJECTED' ? 'Please update your shop and submit it again.' : null, admin.id, parsed.data.shopId],
      );
      return 'UPDATED';
    });

    if (result === 'MISSING') return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
    if (result === 'SELF') return NextResponse.json({ error: 'You cannot review your own shop.' }, { status: 422 });
    if (result === 'REVIEWED') return NextResponse.json({ error: 'This shop has already been reviewed.' }, { status: 409 });
    if (result === 'NOT_MEMBER') return NextResponse.json({ error: 'The shop owner no longer has approved membership.' }, { status: 409 });
    return NextResponse.json({ status: parsed.data.status });
  } catch (error) {
    console.error('PATCH /api/admin/shops failed', error);
    return NextResponse.json({ error: 'Unable to review this shop.' }, { status: 500 });
  }
}
