import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveAdmin } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const reviewSchema = z.object({
  requestId: z.string().regex(/^\d+$/).max(20),
  status: z.enum(['APPROVED', 'REJECTED']),
});

export async function GET() {
  try {
    if (!await getActiveAdmin()) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const rows = await queryRows(`SELECT CAST(r.id AS CHAR) AS id, CAST(u.id AS CHAR) AS userId,
        u.full_name AS fullName, u.email, r.status, r.requested_at AS requestedAt,
        r.reviewed_at AS reviewedAt, reviewer.full_name AS reviewedBy
      FROM membership_requests r
      JOIN users u ON u.id = r.user_id
      LEFT JOIN users reviewer ON reviewer.id = r.reviewed_by
      ORDER BY CASE r.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END,
        r.requested_at DESC LIMIT 300`);
    return NextResponse.json({
      requests: rows.map((row) => ({
        ...row,
        id: String(row.id),
        userId: String(row.userId),
        requestedAt: new Date(row.requestedAt).toISOString(),
        reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/admin/membership failed', error);
    return NextResponse.json({ error: 'Unable to load membership requests.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await getActiveAdmin();
    if (!admin) return NextResponse.json({ error: 'Administrator access is required.' }, { status: 403 });
    const parsed = reviewSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Choose a valid membership decision.' }, { status: 422 });

    const result = await withTransaction(async (connection) => {
      const [rows] = await connection.execute(
        'SELECT user_id AS userId, status FROM membership_requests WHERE id = ? FOR UPDATE',
        [parsed.data.requestId],
      );
      const membershipRequest = Array.isArray(rows) ? rows[0] as { userId: string; status: string } | undefined : undefined;
      if (!membershipRequest) return 'MISSING';
      if (membershipRequest.status !== 'PENDING') return 'REVIEWED';
      if (String(membershipRequest.userId) === admin.id) return 'SELF';
      await connection.execute(
        `UPDATE membership_requests SET status = ?, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ?
         WHERE id = ?`,
        [parsed.data.status, admin.id, parsed.data.requestId],
      );
      return 'UPDATED';
    });

    if (result === 'MISSING') return NextResponse.json({ error: 'Membership request not found.' }, { status: 404 });
    if (result === 'REVIEWED') return NextResponse.json({ error: 'This membership request has already been reviewed.' }, { status: 409 });
    if (result === 'SELF') return NextResponse.json({ error: 'You cannot review your own membership request.' }, { status: 422 });
    return NextResponse.json({ status: parsed.data.status });
  } catch (error) {
    console.error('PATCH /api/admin/membership failed', error);
    return NextResponse.json({ error: 'Unable to review this membership request.' }, { status: 500 });
  }
}
