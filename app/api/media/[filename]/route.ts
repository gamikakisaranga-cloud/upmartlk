import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export async function GET(_request: NextRequest, { params }: { params: { filename: string } }) {
  const filename = params.filename;
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  const directory = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? '.uploads');
  try {
    const buffer = await readFile(path.join(directory, filename));
    const extension = filename.split('.').at(-1) ?? '';
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': MIME_BY_EXTENSION[extension] ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
}
