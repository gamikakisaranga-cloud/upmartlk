import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { queryRows, withTransaction } from '@/lib/mysql';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ShopRow = RowDataPacket & { id: string };
type ViewCountRow = RowDataPacket & { viewsCount: number | string };

const DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  const cookieDeviceId = request.cookies.get('upmart_device_id')?.value ?? '';
  const headerDeviceId = request.headers.get('x-upmart-device-id') ?? '';
  const deviceId = DEVICE_ID_PATTERN.test(cookieDeviceId)
    ? cookieDeviceId
    : DEVICE_ID_PATTERN.test(headerDeviceId)
      ? headerDeviceId
      : randomUUID();

  try {
    const shops = await queryRows<ShopRow>(
      `SELECT CAST(s.id AS CHAR) AS id
       FROM member_shops s
       JOIN users u ON u.id = s.user_id AND u.is_active = TRUE
       JOIN membership_requests m ON m.user_id = s.user_id AND m.status = 'APPROVED'
       WHERE s.slug = ? AND s.status = 'PUBLISHED'
       LIMIT 1`,
      [params.slug],
    );
    const shop = shops[0];
    if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });

    const viewsCount = await withTransaction(async (connection) => {
      const [inserted] = await connection.execute<ResultSetHeader>(
        'INSERT IGNORE INTO shop_device_views (shop_id, device_id) VALUES (?, ?)',
        [shop.id, deviceId],
      );
      if (inserted.affectedRows > 0) {
        await connection.execute<ResultSetHeader>(
          'UPDATE member_shops SET views_count = views_count + 1 WHERE id = ?',
          [shop.id],
        );
      }
      const [rows] = await connection.execute<ViewCountRow[]>(
        'SELECT views_count AS viewsCount FROM member_shops WHERE id = ? LIMIT 1',
        [shop.id],
      );
      return Number(rows[0]?.viewsCount ?? 0);
    });

    const response = NextResponse.json({ deviceId, viewsCount });
    response.cookies.set('upmart_device_id', deviceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 400,
    });
    return response;
  } catch (error) {
    console.error('Could not record shop view by device.', error);
    return NextResponse.json({ error: 'Could not record shop view.' }, { status: 500 });
  }
}
