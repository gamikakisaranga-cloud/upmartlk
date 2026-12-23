import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { queryRows } from '@/lib/mysql';
import type { RowDataPacket } from 'mysql2/promise';

type UserCredentialsRow = RowDataPacket & {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: string;
  isActive: number;
};

const credentialsSchema = z.object({
  email: z.string().email().max(191),
  password: z.string().min(1).max(128),
});

export const authOptions: NextAuthOptions = {
  providers: [CredentialsProvider({
    name: 'Email and password',
    credentials: { email: { label: 'Email', type: 'email' }, password: { label: 'Password', type: 'password' } },
    async authorize(credentials) {
      const parsed = credentialsSchema.safeParse(credentials);
      if (!parsed.success) return null;
      const users = await queryRows<UserCredentialsRow>(
        `SELECT CAST(id AS CHAR) AS id, full_name AS fullName, email, password_hash AS passwordHash,
            role, is_active AS isActive
          FROM users WHERE email = ? LIMIT 1`,
        [parsed.data.email.toLowerCase()],
      );
      const user = users[0];
      if (!user || !user.isActive || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return null;
      return { id: String(user.id), name: user.fullName, email: user.email, role: user.role };
    },
  })],
  session: { strategy: 'jwt', maxAge: 20 * 60 },
  pages: { signIn: '/signin' },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as typeof user & { role?: string }).role ?? 'USER';
      } else if (trigger === 'update' && typeof session?.name === 'string') {
        token.name = session.name;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? '');
        session.user.role = String(token.role ?? 'USER');
      }
      return session;
    },
  },
};

export async function getActiveUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  const users = await queryRows<UserCredentialsRow>(
    `SELECT CAST(id AS CHAR) AS id, full_name AS fullName, email, password_hash AS passwordHash,
        role, is_active AS isActive
      FROM users WHERE id = ? LIMIT 1`,
    [session.user.id],
  );
  const user = users[0];
  if (!user || !user.isActive) return null;
  return { id: String(user.id), fullName: user.fullName, email: user.email, role: user.role };
}

export async function getActiveAdmin() {
  const user = await getActiveUser();
  return user?.role === 'ADMIN' ? user : null;
}
