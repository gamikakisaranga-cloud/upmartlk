import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2/promise';
import { getActiveUser } from '@/lib/auth';
import { execute, queryRows, withTransaction } from '@/lib/mysql';
import { parseShopHours, shopHoursSchema } from '@/lib/member-shop';
import { slugify } from '@/lib/slug';
import {
  ADULT_IMAGE_VIOLATION_LIMIT,
  AdultImageDetectedError,
  ImageModerationUnavailableError,
  assertImageIsAllowed,
  recordAdultImageViolation,
} from '@/lib/image-moderation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const shopFieldsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(20).max(3000),
  location: z.string().trim().min(2).max(160),
  contactPhone: z.string().trim().min(7).max(30),
  whatsappNumber: z.string().trim().max(30).transform((value) => value || null),
});

type ShopRow = RowDataPacket & {
  id: string;
  slug: string;
  name: string;
  description: string;
  location: string;
  contactPhone: string;
  whatsappNumber: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  openingHours: unknown;
  status: string;
  viewsCount: number;
  rejectionReason: string | null;
  reviewedAt: Date | string | null;
};

type UploadedImage = { url: string; path: string };

class ShopImageError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function readShopImage(value: FormDataEntryValue | null, label: string) {
  if (value == null) return null;
  if (typeof File === 'undefined' || !(value instanceof File)) {
    throw new ShopImageError(`${label} must be an image file.`, 415);
  }
  if (value.size === 0) return null;
  if (value.size > MAX_IMAGE_BYTES) {
    throw new ShopImageError(`${label} must be 5 MB or smaller.`, 413);
  }
  return value;
}

async function prepareShopImage(file: File): Promise<Buffer> {
  const input = Buffer.from(await file.arrayBuffer());
  const detected = await fileTypeFromBuffer(input);
  if (!detected || !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime)) {
    throw new ShopImageError('Shop images must be valid JPEG, PNG, or WebP files.', 415);
  }
  await assertImageIsAllowed(input);
  let output: Buffer;
  try {
    output = await sharp(input, { failOn: 'error', limitInputPixels: 25000000 })
      .rotate()
      .resize({ width: 2000, height: 1400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    throw new ShopImageError('This shop image could not be processed. Please choose another image.', 415);
  }
  return output;
}

async function storeShopImage(output: Buffer, directory: string): Promise<UploadedImage> {
  const filename = `${randomUUID()}.webp`;
  const fullPath = path.join(directory, filename);
  await writeFile(fullPath, output, { flag: 'wx' });
  return { url: `/api/media/${filename}`, path: fullPath };
}

async function removeUploadedFiles(paths: string[]) {
  await Promise.all(paths.map(async (filePath) => {
    try {
      await unlink(filePath);
    } catch (error) {
      console.error('Could not remove an unreferenced shop image.', error);
    }
  }));
}

function localShopImagePath(url: string | null, directory: string) {
  const filename = url?.match(/^\/api\/media\/([a-f0-9-]{36}\.webp)$/)?.[1];
  return filename ? path.join(directory, filename) : null;
}

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) return jsonError('Sign in to manage your shop.', 401);
    const membershipRows = await queryRows(
      `SELECT status, reviewed_at AS reviewedAt FROM membership_requests WHERE user_id = ? LIMIT 1`,
      [user.id],
    );
    const membership = membershipRows[0];
    if (membership?.status !== 'APPROVED') return jsonError('An approved membership is required to manage a shop.', 403);

    const [shopRows, profileRows] = await Promise.all([
      queryRows<ShopRow>(`SELECT CAST(id AS CHAR) AS id, slug, name, description, location,
          contact_phone AS contactPhone, whatsapp_number AS whatsappNumber, logo_url AS logoUrl,
          cover_url AS coverUrl, opening_hours AS openingHours, status,
          views_count AS viewsCount, rejection_reason AS rejectionReason, reviewed_at AS reviewedAt
        FROM member_shops WHERE user_id = ? LIMIT 1`, [user.id]),
      queryRows(`SELECT phone_number AS phoneNumber, whatsapp_number AS whatsappNumber FROM users WHERE id = ? LIMIT 1`, [user.id]),
    ]);
    const shop = shopRows[0];
    return NextResponse.json({
      shop: shop ? {
        ...shop,
        id: String(shop.id),
        openingHours: parseShopHours(shop.openingHours),
        viewsCount: Number(shop.viewsCount),
        reviewedAt: shop.reviewedAt ? new Date(shop.reviewedAt).toISOString() : null,
      } : null,
      defaults: {
        contactPhone: profileRows[0]?.phoneNumber ?? '',
        whatsappNumber: profileRows[0]?.whatsappNumber ?? '',
      },
      membershipSince: membership.reviewedAt ? new Date(membership.reviewedAt).toISOString() : null,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/dashboard/shop failed', error);
    return jsonError('Unable to load your shop.', 500);
  }
}

export async function PUT(request: NextRequest) {
  const uploadedPaths: string[] = [];
  try {
    const user = await getActiveUser();
    if (!user) return jsonError('Sign in to manage your shop.', 401);
    const formData = await request.formData();
    const action = formData.get('action');
    if (action !== 'save' && action !== 'submit') return jsonError('Choose whether to save or submit your shop.', 422);

    const parsedFields = shopFieldsSchema.safeParse({
      name: formData.get('name'),
      description: formData.get('description'),
      location: formData.get('location'),
      contactPhone: formData.get('contactPhone'),
      whatsappNumber: formData.get('whatsappNumber'),
    });
    if (!parsedFields.success) return jsonError('Please complete the shop details with valid information.', 422);

    let rawHours: unknown;
    try {
      const hoursValue = formData.get('openingHours');
      if (typeof hoursValue !== 'string') return jsonError('Shop opening hours are missing.', 422);
      rawHours = JSON.parse(hoursValue) as unknown;
    } catch {
      return jsonError('Shop opening hours must be valid JSON.', 422);
    }
    const parsedHours = shopHoursSchema.safeParse(rawHours);
    if (!parsedHours.success) return jsonError('Please enter valid opening and closing times for each open day.', 422);

    const logoFile = readShopImage(formData.get('logo'), 'Shop logo');
    const coverFile = readShopImage(formData.get('cover'), 'Shop cover photo');
    let preparedLogo: Buffer | null = null;
    let preparedCover: Buffer | null = null;
    try {
      preparedLogo = logoFile ? await prepareShopImage(logoFile) : null;
      preparedCover = coverFile ? await prepareShopImage(coverFile) : null;
    } catch (error) {
      if (error instanceof AdultImageDetectedError) {
        try {
          const violation = await recordAdultImageViolation(user.id);
          return jsonError(
            violation.blocked
              ? `Adult content was detected. This was violation ${violation.strikes}; your account has been blocked. Contact an administrator to restore access.`
              : `Adult content was detected. This upload was rejected (violation ${violation.strikes} of ${ADULT_IMAGE_VIOLATION_LIMIT}).`,
            violation.blocked ? 403 : 422,
          );
        } catch (recordError) {
          console.error('Could not record an adult-image violation.', recordError);
          return jsonError('The image was rejected, but its moderation result could not be recorded. Please try again.', 500);
        }
      }
      if (error instanceof ImageModerationUnavailableError) {
        console.error('Local image moderation failed.', error.cause);
        return jsonError('Image safety screening is temporarily unavailable. Please try again later.', 503);
      }
      throw error;
    }
    const uploadDirectory = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? '.uploads');
    if (preparedLogo || preparedCover) await mkdir(uploadDirectory, { recursive: true });
    const uploadedLogo = preparedLogo ? await storeShopImage(preparedLogo, uploadDirectory) : null;
    if (uploadedLogo) uploadedPaths.push(uploadedLogo.path);
    const uploadedCover = preparedCover ? await storeShopImage(preparedCover, uploadDirectory) : null;
    if (uploadedCover) uploadedPaths.push(uploadedCover.path);

    const status = action === 'submit' ? 'PENDING' : 'DRAFT';
    const saved = await withTransaction(async (connection) => {
      const [userRows] = await connection.execute(
        'SELECT id FROM users WHERE id = ? AND is_active = TRUE FOR UPDATE',
        [user.id],
      );
      if (!Array.isArray(userRows) || userRows.length === 0) return { kind: 'inactive' as const };

      const [membershipRows] = await connection.execute(
        'SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1 FOR UPDATE',
        [user.id],
      );
      const membership = Array.isArray(membershipRows) ? membershipRows[0] as { status: string } | undefined : undefined;
      if (membership?.status !== 'APPROVED') return { kind: 'not-approved' as const };

      const [shopRows] = await connection.execute(
        `SELECT id, slug, logo_url AS logoUrl, cover_url AS coverUrl
         FROM member_shops WHERE user_id = ? LIMIT 1 FOR UPDATE`,
        [user.id],
      );
      const existing = Array.isArray(shopRows) ? shopRows[0] as {
        id: string; slug: string; logoUrl: string | null; coverUrl: string | null;
      } | undefined : undefined;
      const logoUrl = uploadedLogo?.url ?? existing?.logoUrl ?? null;
      const coverUrl = uploadedCover?.url ?? existing?.coverUrl ?? null;
      const fields = parsedFields.data;
      if (existing) {
        await connection.execute(
          `UPDATE member_shops SET name = ?, description = ?, location = ?, contact_phone = ?,
             whatsapp_number = ?, logo_url = ?, cover_url = ?, opening_hours = ?, status = ?,
             rejection_reason = NULL, reviewed_at = NULL, reviewed_by = NULL
           WHERE id = ?`,
          [
            fields.name, fields.description, fields.location, fields.contactPhone,
            fields.whatsappNumber, logoUrl, coverUrl, JSON.stringify(parsedHours.data), status, existing.id,
          ],
        );
        return {
          kind: 'saved' as const,
          slug: existing.slug,
          oldLogoPath: uploadedLogo ? localShopImagePath(existing.logoUrl, uploadDirectory) : null,
          oldCoverPath: uploadedCover ? localShopImagePath(existing.coverUrl, uploadDirectory) : null,
        };
      }

      const slug = `${slugify(fields.name)}-${randomUUID().slice(0, 8)}`;
      await connection.execute(
        `INSERT INTO member_shops
          (user_id, slug, name, description, location, contact_phone, whatsapp_number,
           logo_url, cover_url, opening_hours, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id, slug, fields.name, fields.description, fields.location, fields.contactPhone,
          fields.whatsappNumber, logoUrl, coverUrl, JSON.stringify(parsedHours.data), status,
        ],
      );
      return { kind: 'saved' as const, slug, oldLogoPath: null, oldCoverPath: null };
    });

    if (saved.kind === 'not-approved') {
      await removeUploadedFiles(uploadedPaths);
      return jsonError('An approved membership is required to manage a shop.', 403);
    }
    if (saved.kind === 'inactive') {
      await removeUploadedFiles(uploadedPaths);
      return jsonError('Your account is inactive. Sign in with an active account to manage your shop.', 401);
    }
    uploadedPaths.length = 0;
    await removeUploadedFiles([saved.oldLogoPath, saved.oldCoverPath].filter((filePath): filePath is string => Boolean(filePath)));
    return NextResponse.json({ status, slug: saved.slug });
  } catch (error) {
    await removeUploadedFiles(uploadedPaths);
    if (error instanceof ShopImageError) return jsonError(error.message, error.status);
    console.error('PUT /api/dashboard/shop failed', error);
    return jsonError('Unable to save your shop.', 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getActiveUser();
    if (!user) return jsonError('Sign in to manage your shop.', 401);
    const action = z.object({ action: z.literal('unpublish') }).safeParse(await request.json());
    if (!action.success) return jsonError('Choose a valid shop action.', 422);
    const membership = await queryRows('SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1', [user.id]);
    if (membership[0]?.status !== 'APPROVED') return jsonError('An approved membership is required to manage a shop.', 403);
    const result = await queryRows(
      `SELECT CAST(id AS CHAR) AS id FROM member_shops WHERE user_id = ? AND status = 'PUBLISHED' LIMIT 1`,
      [user.id],
    );
    if (!result[0]) return jsonError('There is no published shop to unpublish.', 404);
    await execute(`UPDATE member_shops SET status = 'DRAFT' WHERE id = ? AND user_id = ?`, [result[0].id, user.id]);
    return NextResponse.json({ status: 'DRAFT' });
  } catch (error) {
    console.error('PATCH /api/dashboard/shop failed', error);
    return jsonError('Unable to update your shop.', 500);
  }
}
