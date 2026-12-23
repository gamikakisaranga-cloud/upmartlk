import { loadEnvConfig } from '@next/env';
import mysql from 'mysql2/promise';
import { unlink } from 'node:fs/promises';
import path from 'node:path';

loadEnvConfig(process.cwd());

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Set DATABASE_URL in .env before cleaning expired listings.');
  const url = new URL(connectionString);
  const connection = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\/+/, '')),
  });

  try {
    const [imageRows] = await connection.execute(
      `SELECT DISTINCT image.image_url AS imageUrl
       FROM listing_images image JOIN listings listing ON listing.id = image.listing_id
       WHERE listing.expires_at IS NOT NULL AND listing.expires_at <= CURRENT_TIMESTAMP`,
    );
    const images = Array.isArray(imageRows) ? imageRows as { imageUrl: string }[] : [];
    const [result] = await connection.execute(
      'DELETE FROM listings WHERE expires_at IS NOT NULL AND expires_at <= CURRENT_TIMESTAMP',
    );
    const deletedCount = (result as { affectedRows: number }).affectedRows;
    const uploadDirectory = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? '.uploads');
    let removedImages = 0;
    for (const { imageUrl } of images) {
      const match = /^\/api\/media\/([A-Za-z0-9._-]+)$/.exec(imageUrl);
      if (!match) continue;
      try {
        await unlink(path.join(uploadDirectory, match[1]));
        removedImages++;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
    console.log(`Deleted ${deletedCount} expired listing(s) and removed ${removedImages} uploaded image(s).`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('Expired listing cleanup failed.', error);
  process.exitCode = 1;
});
