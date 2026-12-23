import { loadEnvConfig } from '@next/env';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';

loadEnvConfig(process.cwd());

async function main() {
  const email = (process.argv[2] ?? 'admin@upmart.lk').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Provide a valid admin email address.');
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL in .env before creating an administrator.');
  const url = new URL(connectionString);
  const connection = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
  });

  try {
    const [existing] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (Array.isArray(existing) && existing.length > 0) {
      throw new Error(`An account already exists for ${email}; no credentials were changed.`);
    }
    const temporaryPassword = randomBytes(21).toString('base64url');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    await connection.execute(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, 'ADMIN', TRUE)`,
      ['UpMart Administrator', email, passwordHash],
    );
    console.log('Administrator account created. Save these credentials now; the password will not be shown again.');
    console.log(`Email: ${email}`);
    console.log(`Temporary password: ${temporaryPassword}`);
    console.log('Sign in at /signin, then immediately change it from Password in the navigation.');
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('Could not create administrator.', error);
  process.exitCode = 1;
});
