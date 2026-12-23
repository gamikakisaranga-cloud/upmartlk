import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { queryRows, execute } from '@/lib/mysql';

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(254),
  phoneNumber: z.string().trim().min(7).max(25).optional().or(z.literal('')),
  password: z.string().min(10).max(128),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Please check the registration fields.', details: parsed.error.flatten() }, { status: 422 });
    const email = parsed.data.email.toLowerCase();
    const existing = await queryRows('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const inserted = await execute(
      'INSERT INTO users (full_name, email, phone_number, password_hash) VALUES (?, ?, ?, ?)',
      [parsed.data.fullName, email, parsed.data.phoneNumber || null, passwordHash],
    );
    const user = { id: String(inserted.insertId), fullName: parsed.data.fullName, email };
    return NextResponse.json({ data: user, message: 'Account created. Sign in to continue.' }, { status: 201 });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    console.error('POST /api/auth/register failed', error);
    return NextResponse.json({ error: 'Unable to create your account right now.' }, { status: 500 });
  }
}
