import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getActiveUser } from '@/lib/auth';
import { execute, queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});

type PasswordRow = RowDataPacket & { passwordHash: string };

export async function PATCH(request: NextRequest) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to change your password.' }, { status: 401 });
  try {
    const parsed = passwordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Your new password must be at least 12 characters.' }, { status: 422 });
    }
    const rows = await queryRows<PasswordRow>(
      'SELECT password_hash AS passwordHash FROM users WHERE id = ? AND is_active = TRUE LIMIT 1',
      [user.id],
    );
    if (!rows[0] || !(await bcrypt.compare(parsed.data.currentPassword, rows[0].passwordHash))) {
      return NextResponse.json({ error: 'Your current password is incorrect.' }, { status: 422 });
    }
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const result = await execute(
      'UPDATE users SET password_hash = ? WHERE id = ? AND is_active = TRUE',
      [passwordHash, user.id],
    );
    if (!result.affectedRows) return NextResponse.json({ error: 'Your account could not be updated.' }, { status: 409 });
    return NextResponse.json({ message: 'Your password has been changed.' });
  } catch (error) {
    console.error('PATCH /api/account/password failed', error);
    return NextResponse.json({ error: 'Unable to change your password right now.' }, { status: 500 });
  }
}
