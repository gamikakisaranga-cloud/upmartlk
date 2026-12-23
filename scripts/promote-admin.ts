import { loadEnvConfig } from '@next/env';
import mysql from 'mysql2/promise';

loadEnvConfig(process.cwd());

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Usage: npm run db:promote-admin -- user@example.com');
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL in .env before promoting an administrator.');
  const url = new URL(connectionString);
  const connection = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
  });
  try {
    const [result] = await connection.execute(
      'UPDATE users SET role = ?, is_active = TRUE WHERE email = ?',
      ['ADMIN', email],
    );
    if ((result as { affectedRows: number }).affectedRows === 0) {
      const [rows] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error(`No account was found for ${email}. Create the account first, then rerun this command.`);
      }
    }
    console.log(`Administrator access enabled for ${email}. Sign out and sign in again to refresh the session.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('Could not promote administrator.', error);
  process.exitCode = 1;
});
