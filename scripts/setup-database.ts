import { loadEnvConfig } from '@next/env';
import mysql from 'mysql2/promise';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

loadEnvConfig(process.cwd());

async function main() {
  const freshInstall = process.argv.includes('--fresh');
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL in .env before setting up MySQL.');
  const url = new URL(connectionString);
  const connection = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\/+/, '')),
    multipleStatements: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
  });

  try {
    if (freshInstall) {
      console.warn('DESTRUCTIVE fresh install: dropping and recreating the upmart database.');
    }
    const schemaPath = path.join(
      process.cwd(),
      'database',
      freshInstall ? 'fresh-install.sql' : 'schema.sql',
    );
    const schema = await readFile(schemaPath, 'utf8');
    const setupSql = freshInstall
      ? schema
      : schema.replace(
        /CREATE DATABASE IF NOT EXISTS upmart\s+CHARACTER SET utf8mb4\s+COLLATE utf8mb4_unicode_ci;\s*USE upmart;/i,
        '',
      );
    await connection.query(setupSql);
    const migrationsPath = path.join(process.cwd(), 'database', 'migrations');
    const migrationFiles = (await readdir(migrationsPath)).filter((file) => file.endsWith('.sql')).sort();
    for (const migrationFile of migrationFiles) {
      await connection.query(await readFile(path.join(migrationsPath, migrationFile), 'utf8'));
      console.log(`Applied additive migration: ${migrationFile}`);
    }
    console.log(`MySQL ${freshInstall ? 'fresh install' : 'schema setup'} and starter category data are ready.`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('MySQL setup failed.', error);
  process.exitCode = 1;
});
