import { ImageResponse } from 'next/og';
import { queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

export const runtime = 'nodejs';
export const alt = 'UpMart.lk listing';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ListingOpenGraphImage({ params }: { params: { slug: string } }) {
  let title = 'UpMart.lk listing';
  let location = 'Sri Lanka';
  if (process.env.DATABASE_URL) {
    const rows = await queryRows<RowDataPacket & { title: string; city: string; district: string }>(
      `SELECT title,city,district FROM listings
       WHERE slug=? AND status='ACTIVE' AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1`,
      [params.slug],
    );
    if (rows[0]) {
      title = rows[0].title;
      location = rows[0].city || rows[0].district || 'Sri Lanka';
    }
  }
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#fff8df', color: '#1e232a', padding: '72px' }}>
      <div style={{ fontSize: 30, fontWeight: 900, color: '#a66f00' }}>UpMart.lk</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ fontSize: 64, lineHeight: 1.05, fontWeight: 900, maxWidth: 1050 }}>{title}</div>
        <div style={{ fontSize: 32, color: '#64748b' }}>{location}, Sri Lanka</div>
      </div>
    </div>,
    size,
  );
}
