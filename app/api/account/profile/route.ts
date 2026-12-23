import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DISTRICTS_BY_PROVINCE } from '@/lib/locations';
import { getActiveUser } from '@/lib/auth';
import { execute, queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  province: z.string().trim().max(100),
  district: z.string().trim().max(100),
  city: z.string().trim().max(120),
});

type ProfileRow = RowDataPacket & {
  fullName: string;
  email: string;
  province: string | null;
  district: string | null;
  city: string | null;
};

export async function GET() {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to view your account settings.' }, { status: 401 });

  try {
    const rows = await queryRows<ProfileRow>(
      `SELECT full_name AS fullName, email, profile_province AS province,
          profile_district AS district, profile_city AS city
        FROM users WHERE id = ? AND is_active = TRUE LIMIT 1`,
      [user.id],
    );
    if (!rows[0]) return NextResponse.json({ error: 'Your account could not be found.' }, { status: 404 });
    return NextResponse.json({ data: rows[0] });
  } catch (error) {
    console.error('GET /api/account/profile failed', error);
    return NextResponse.json({ error: 'Unable to load your account settings.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to update your account settings.' }, { status: 401 });

  try {
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter a valid name and location.' }, { status: 422 });
    const { fullName, province, district, city } = parsed.data;
    const hasLocation = Boolean(province || district || city);
    if (hasLocation && (!province || !district || !city || !DISTRICTS_BY_PROVINCE[province]?.includes(district))) {
      return NextResponse.json({ error: 'Choose a valid province and matching district, and enter your city or area.' }, { status: 422 });
    }

    await execute(
      `UPDATE users SET full_name = ?, profile_province = ?, profile_district = ?, profile_city = ?
        WHERE id = ? AND is_active = TRUE`,
      [fullName, province || null, district || null, city || null, user.id],
    );
    return NextResponse.json({ message: 'Your profile has been updated.', data: { fullName, province, district, city } });
  } catch (error) {
    console.error('PATCH /api/account/profile failed', error);
    return NextResponse.json({ error: 'Unable to update your account settings.' }, { status: 500 });
  }
}