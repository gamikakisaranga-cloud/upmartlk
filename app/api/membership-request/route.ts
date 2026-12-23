import { NextResponse } from 'next/server';
import { getActiveUser } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view your membership request.' }, { status: 401 });
    const rows = await queryRows(
      'SELECT status, requested_at AS requestedAt, reviewed_at AS reviewedAt FROM membership_requests WHERE user_id = ? LIMIT 1',
      [user.id],
    );
    const request = rows[0];
    return NextResponse.json({
      request: request ? {
        status: request.status,
        requestedAt: new Date(request.requestedAt).toISOString(),
        reviewedAt: request.reviewedAt ? new Date(request.reviewedAt).toISOString() : null,
      } : null,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/membership-request failed', error);
    return NextResponse.json({ error: 'Unable to load your membership request.' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to request membership.' }, { status: 401 });

    const result = await withTransaction(async (connection) => {
      await connection.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [user.id]);
      const [requestRows] = await connection.execute(
        'SELECT id, status FROM membership_requests WHERE user_id = ? FOR UPDATE',
        [user.id],
      );
      const existing = Array.isArray(requestRows) ? requestRows[0] as { id: string; status: string } | undefined : undefined;
      if (!existing) {
        await connection.execute('INSERT INTO membership_requests (user_id) VALUES (?)', [user.id]);
        return 'PENDING';
      }
      if (existing.status === 'REJECTED') {
        await connection.execute(
          `UPDATE membership_requests SET status = 'PENDING', requested_at = CURRENT_TIMESTAMP,
            reviewed_at = NULL, reviewed_by = NULL WHERE id = ?`,
          [existing.id],
        );
        return 'PENDING';
      }
      return existing.status;
    });

    return NextResponse.json({ status: result }, { status: result === 'PENDING' ? 201 : 200 });
  } catch (error) {
    console.error('POST /api/membership-request failed', error);
    return NextResponse.json({ error: 'Unable to submit your membership request.' }, { status: 500 });
  }
}
