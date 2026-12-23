import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getActiveUser } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const deleteSchema = z.object({ password: z.string().min(1).max(128) });
type PasswordRow = RowDataPacket & { passwordHash: string };

export async function DELETE(request: NextRequest) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to delete your account.' }, { status: 401 });

  try {
    const parsed = deleteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter your password to confirm account deletion.' }, { status: 422 });
    const rows = await queryRows<PasswordRow>(
      'SELECT password_hash AS passwordHash FROM users WHERE id = ? AND is_active = TRUE LIMIT 1',
      [user.id],
    );
    if (!rows[0] || !(await bcrypt.compare(parsed.data.password, rows[0].passwordHash))) {
      return NextResponse.json({ error: 'Your password is incorrect.' }, { status: 422 });
    }

    const deleted = await withTransaction(async (connection) => {
      await connection.execute('DELETE FROM listings WHERE user_id = ?', [user.id]);
      const [result] = await connection.execute<ResultSetHeader>(
        'DELETE FROM users WHERE id = ? AND is_active = TRUE',
        [user.id],
      );
      return result;
    });
    if (!deleted.affectedRows) return NextResponse.json({ error: 'Your account could not be deleted.' }, { status: 409 });
    return NextResponse.json({ message: 'Your account and listings have been deleted.' });
  } catch (error) {
    console.error('DELETE /api/account failed', error);
    return NextResponse.json({ error: 'Unable to delete your account right now.' }, { status: 500 });
  }
}