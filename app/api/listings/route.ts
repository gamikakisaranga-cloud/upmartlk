import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import { queryRows, withTransaction } from '@/lib/mysql';
import type { ResultSetHeader } from 'mysql2/promise';
import { getActiveUser } from '@/lib/auth';
import { slugify } from '@/lib/slug';
import { DISTRICTS_BY_PROVINCE } from '@/lib/locations';
import { watermarkImage, type WatermarkFormat } from '@/lib/watermark';
import { listingInputSchema, validateListingAttributes, validateListingCondition } from '@/lib/listing-schema';
import { searchTokenRegex, tokenizeSearchQuery } from '@/lib/search';
import {
  ADULT_IMAGE_VIOLATION_LIMIT,
  AdultImageDetectedError,
  ImageModerationUnavailableError,
  assertImageIsAllowed,
  recordAdultImageViolation,
} from '@/lib/image-moderation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MEMBER_IMAGE_LIMIT = 15;
const NORMAL_IMAGE_LIMIT = 5;
const uploadSizeMb = Number(process.env.MAX_UPLOAD_SIZE_MB ?? 5);
const MAX_FILE_BYTES = (Number.isFinite(uploadSizeMb) && uploadSizeMb > 0 ? uploadSizeMb : 5) * 1024 * 1024;
const ALLOWED_IMAGE_EXTENSIONS = new Set<string>(['jpg', 'png', 'webp']);

function isWatermarkFormat(extension: string): extension is WatermarkFormat {
  return ALLOWED_IMAGE_EXTENSIONS.has(extension);
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function monthlyQuotaError(limit: number, used: number) {
  const member = limit === 20;
  return NextResponse.json({
    error: `Your ${member ? 'membership' : 'regular account'} limit of ${limit} ads for this calendar month has been reached.`,
    quota: { limit, used, remaining: 0 },
  }, { status: 429 });
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const one = (key: string) => params.get(key)?.trim() ?? '';
    const positiveInteger = (value: string, fallback: number, max = Number.MAX_SAFE_INTEGER) => {
      if (!value) return fallback;
      if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) return null;
      return Number(value);
    };
    const priceValue = (key: string) => {
      const value = one(key);
      if (!value) return { value: undefined, invalid: false };
      const number = Number(value);
      return { value: number, invalid: !Number.isFinite(number) || number < 0 || number > 999999999999 };
    };
    const page = positiveInteger(one('page'), 1);
    const pageSize = positiveInteger(one('limit'), 12, 48);
    if (page === null || pageSize === null) return jsonError('Page must be positive, and limit must be between 1 and 48.', 422);
    const q = (one('q') || one('search')).slice(0, 120);
    const category = one('category').slice(0, 120);
    const subcategory = one('subcategory').slice(0, 140);
    const province = one('province').slice(0, 100);
    const district = one('district').slice(0, 100);
    const city = one('city').slice(0, 120);
    const condition = one('condition').toUpperCase();
    const minPriceResult = priceValue('minPrice');
    const maxPriceResult = priceValue('maxPrice');
    if (minPriceResult.invalid || maxPriceResult.invalid) return jsonError('Price filters must be valid non-negative amounts.', 422);
    const minPrice = minPriceResult.value;
    const maxPrice = maxPriceResult.value;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      return jsonError('Minimum price cannot exceed maximum price.', 422);
    }
    const sort = one('sort') || (q ? 'relevance' : 'newest');
    const sortable = ['newest', 'oldest', 'price_asc', 'price_desc', 'popular', 'relevance'];
    if (!sortable.includes(sort)) return jsonError('Choose a supported sort order.', 422);
    const dateFrom = one('dateFrom');
    const dateTo = one('dateTo');
    const isDate = (value: string) => {
      if (!value) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if (!isDate(dateFrom) || !isDate(dateTo) || dateFrom && dateTo && dateFrom > dateTo) {
      return jsonError('Publication dates must be valid, and start date must not be after end date.', 422);
    }
    if (condition && !['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'FOR_PARTS', 'NOT_APPLICABLE'].includes(condition)) {
      return jsonError('Choose a supported listing condition.', 422);
    }
    const minYear = priceValue('minYear');
    const maxYear = priceValue('maxYear');
    const minMileage = priceValue('minMileage');
    const maxMileage = priceValue('maxMileage');
    if ([minYear, maxYear, minMileage, maxMileage].some((value) => value.invalid)) {
      return jsonError('Attribute range filters must be valid non-negative numbers.', 422);
    }
    if (minYear.value !== undefined && maxYear.value !== undefined && minYear.value > maxYear.value
      || minMileage.value !== undefined && maxMileage.value !== undefined && minMileage.value > maxMileage.value) {
      return jsonError('Minimum attribute values cannot exceed maximum values.', 422);
    }
    const clauses = ['l.status = ?', '(l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)'];
    const values: (string | number)[] = ['ACTIVE'];
    if (q) {
      const tokens = tokenizeSearchQuery(q);
      if (tokens.length === 0) {
        clauses.push('1 = 0');
      } else {
        for (const token of tokens) {
          const pattern = searchTokenRegex(token);
          clauses.push(`(l.title REGEXP ? OR l.description REGEXP ? OR c.name REGEXP ? OR sc.name REGEXP ?
            OR l.city REGEXP ? OR l.district REGEXP ?
            OR EXISTS (SELECT 1 FROM listing_attribute_values qav WHERE qav.listing_id = l.id
              AND qav.text_value REGEXP ?))`);
          values.push(...Array(7).fill(pattern));
        }
      }
    }
    if (category) {
      clauses.push('c.slug = ?');
      values.push(category);
    }
    if (subcategory) {
      clauses.push('sc.slug = ?');
      values.push(subcategory);
    }
    if (province) {
      clauses.push('l.province = ?');
      values.push(province);
    }
    if (district) {
      clauses.push('l.district = ?');
      values.push(district);
    }
    if (city) {
      clauses.push('l.city LIKE ?');
      values.push(`${city.replace(/[\\%_]/g, '\\$&')}%`);
    }
    if (condition) {
      clauses.push('l.item_condition = ?');
      values.push(condition);
    }
    const verified = one('verified');
    if (verified && verified !== 'true' && verified !== 'false') return jsonError('Verified seller filter must be true or false.', 422);
    if (verified) {
      clauses.push('u.is_email_verified = ?');
      values.push(verified === 'true' ? 1 : 0);
    }
    if (dateFrom) {
      clauses.push('l.created_at >= ?');
      values.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
      clauses.push('l.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      values.push(`${dateTo} 00:00:00`);
    }
    if (minPrice !== undefined) {
      clauses.push('l.price >= ?');
      values.push(minPrice);
    }
    if (maxPrice !== undefined) {
      clauses.push('l.price <= ?');
      values.push(maxPrice);
    }

    const attrRows = subcategory
      ? await queryRows(`SELECT sc.attribute_schema AS attributeSchema FROM subcategories sc
          JOIN categories c ON c.id = sc.category_id
          WHERE sc.slug = ? AND (? = '' OR c.slug = ?) AND sc.is_active = TRUE AND c.is_active = TRUE`,
        [subcategory, category, category])
      : category
        ? await queryRows(`SELECT sc.attribute_schema AS attributeSchema FROM subcategories sc
            JOIN categories c ON c.id = sc.category_id
            WHERE c.slug = ? AND sc.is_active = TRUE AND c.is_active = TRUE`, [category])
        : [];
    const allowedAttributes = new Map<string, { type: string; options?: string[] }>();
    for (const row of attrRows) {
      const schema = typeof row.attributeSchema === 'string' ? JSON.parse(row.attributeSchema) : row.attributeSchema;
      if (!Array.isArray(schema)) continue;
      for (const field of schema) {
        if (field && typeof field.key === 'string' && ['text', 'number', 'select'].includes(field.type)) {
          allowedAttributes.set(field.key, { type: field.type, options: Array.isArray(field.options) ? field.options : undefined });
        }
      }
    }
    const rangeFilters = [
      { key: 'year', min: minYear.value, max: maxYear.value },
      { key: 'mileage', min: minMileage.value, max: maxMileage.value },
    ];
    for (const [parameter, rawValue] of params.entries()) {
      const match = /^(minAttr|maxAttr)\[(.+)\]$/.exec(parameter);
      if (!match || !rawValue.trim()) continue;
      const numeric = Number(rawValue);
      if (!Number.isFinite(numeric) || numeric < 0) return jsonError(`${match[2]} range must be a valid non-negative number.`, 422);
      let range = rangeFilters.find((item) => item.key === match[2]);
      if (!range) {
        range = { key: match[2], min: undefined, max: undefined };
        rangeFilters.push(range);
      }
      if (match[1] === 'minAttr') range.min = numeric;
      else range.max = numeric;
    }
    for (const range of rangeFilters) {
      if (range.min === undefined && range.max === undefined) continue;
      if (range.min !== undefined && range.max !== undefined && range.min > range.max) {
        return jsonError(`Minimum ${range.key} cannot exceed its maximum.`, 422);
      }
      const matchedField = [...allowedAttributes.entries()].find(([key]) =>
        range.key === 'mileage'
          ? key.toLowerCase().includes('mileage')
          : key.toLowerCase() === range.key.toLowerCase(),
      );
      const field = matchedField?.[1];
      if (!field || field.type !== 'number') return jsonError(`The ${range.key} range is not available for this category.`, 422);
      const attributeKey = matchedField[0];
      const conditions: string[] = [];
      values.push(attributeKey);
      if (range.min !== undefined) { conditions.push('rav.numeric_value >= ?'); values.push(range.min); }
      if (range.max !== undefined) { conditions.push('rav.numeric_value <= ?'); values.push(range.max); }
      clauses.push(`EXISTS (SELECT 1 FROM listing_attribute_values rav
        WHERE rav.listing_id = l.id AND rav.attribute_key = ? AND ${conditions.join(' AND ')})`);
    }
    for (const [parameter, value] of params.entries()) {
      const match = /^attr\[(.+)\]$/.exec(parameter) ?? /^attr\.(.+)$/.exec(parameter);
      if (!match || !value.trim()) continue;
      const key = match[1];
      const field = allowedAttributes.get(key);
      if (!field) return jsonError(`The ${key} filter is not available for the selected category.`, 422);
      const normalized = value.trim().slice(0, 100);
      if (field.type === 'number') {
        const numeric = Number(normalized);
        if (!Number.isFinite(numeric)) return jsonError(`${key} must be a valid number.`, 422);
        clauses.push('EXISTS (SELECT 1 FROM listing_attribute_values av WHERE av.listing_id = l.id AND av.attribute_key = ? AND av.numeric_value = ?)');
        values.push(key, numeric);
      } else {
        if (field.options && !field.options.includes(normalized)) return jsonError(`Choose a valid ${key} value.`, 422);
        clauses.push('EXISTS (SELECT 1 FROM listing_attribute_values av WHERE av.listing_id = l.id AND av.attribute_key = ? AND av.text_value LIKE ?)');
        values.push(key, `${normalized.replace(/[\\%_]/g, '\\$&')}%`);
      }
    }
    const relevanceTokens = tokenizeSearchQuery(q);
    const relevanceOrder = q && relevanceTokens.length > 0
      ? (() => {
        const escapedQuery = q.replace(/[\\%_]/g, '\\$&');
        const tokenMatch = (column: string) => relevanceTokens.map(() => `${column} REGEXP ?`).join(' AND ');
        return {
          sql: `CASE WHEN LOWER(l.title) = LOWER(?) THEN 0
            WHEN l.title LIKE ? ESCAPE '\\\\' THEN 1
            WHEN (${tokenMatch('l.title')}) THEN 2
            WHEN ((${tokenMatch('c.name')}) OR (${tokenMatch('sc.name')})) THEN 3
            ELSE 4 END, l.created_at DESC, l.id DESC`,
          values: [
            q, `${escapedQuery}%`,
            ...relevanceTokens.map(searchTokenRegex),
            ...relevanceTokens.map(searchTokenRegex),
            ...relevanceTokens.map(searchTokenRegex),
          ],
        };
      })()
      : null;
    const orderBy = sort === 'price_asc'
      ? 'l.price IS NULL ASC, l.price ASC, l.id DESC'
      : sort === 'price_desc'
        ? 'l.price IS NULL ASC, l.price DESC, l.id DESC'
        : sort === 'oldest'
          ? 'l.created_at ASC, l.id ASC'
          : sort === 'popular'
            ? 'l.views_count DESC, l.id DESC'
            : sort === 'relevance' && relevanceOrder
              ? relevanceOrder.sql
              : 'l.created_at DESC, l.id DESC';
    const orderValues = sort === 'relevance' && relevanceOrder ? relevanceOrder.values : [];
    const filterSql = clauses.join(' AND ');
    const [rows, countRows] = await Promise.all([
      queryRows(`SELECT CAST(l.id AS CHAR) AS id, CAST(l.user_id AS CHAR) AS userId,
          CAST(l.category_id AS CHAR) AS categoryId, CAST(l.subcategory_id AS CHAR) AS subcategoryId,
          l.title, l.slug, l.description, l.price, l.item_condition AS \`condition\`,
          l.province, l.district, l.city, l.latitude, l.longitude,
          l.dynamic_attributes AS dynamicAttributes, l.status, l.views_count AS viewsCount,
          l.created_at AS createdAt, l.updated_at AS updatedAt,
          c.name AS categoryName, c.slug AS categorySlug,
          sc.name AS subcategoryName, sc.slug AS subcategorySlug,
          u.full_name AS sellerName, u.is_email_verified AS sellerVerified,
          EXISTS (SELECT 1 FROM membership_requests mr WHERE mr.user_id = l.user_id AND mr.status = 'APPROVED') AS isMember,
          COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone,
          (l.contact_preference IN ('WHATSAPP', 'BOTH')) AS allowWhatsApp,
          (SELECT JSON_OBJECT('url', image.image_url, 'altText', image.alt_text)
             FROM listing_images image WHERE image.listing_id = l.id
             ORDER BY image.is_cover DESC, image.display_order ASC, image.id ASC LIMIT 1) AS image
        FROM listings l
        JOIN categories c ON c.id = l.category_id
        JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
        JOIN users u ON u.id = l.user_id
        WHERE ${filterSql}
        ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      [...values, ...orderValues, pageSize, (page - 1) * pageSize]),
      queryRows(`SELECT COUNT(*) AS total FROM listings l
        JOIN categories c ON c.id = l.category_id
        JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
        JOIN users u ON u.id = l.user_id
        WHERE ${filterSql}`, values),
    ]);
    const items = rows.map((row) => ({
      id: String(row.id), userId: String(row.userId), categoryId: String(row.categoryId),
      subcategoryId: String(row.subcategoryId), title: row.title, slug: row.slug,
      description: row.description, price: row.price == null ? null : Number(row.price),
      condition: row.condition, province: row.province, district: row.district, city: row.city,
      latitude: row.latitude == null ? null : Number(row.latitude),
      longitude: row.longitude == null ? null : Number(row.longitude),
      dynamicAttributes: row.dynamicAttributes, status: row.status, viewsCount: Number(row.viewsCount),
      createdAt: new Date(row.createdAt).toISOString(), updatedAt: new Date(row.updatedAt).toISOString(),
      category: { name: row.categoryName, slug: row.categorySlug },
      subcategory: { name: row.subcategoryName, slug: row.subcategorySlug },
      isMember: Boolean(row.isMember),
      user: { fullName: row.sellerName, isVerified: Boolean(row.sellerVerified) },
      contactPhone: row.contactPhone, allowWhatsApp: Boolean(row.allowWhatsApp),
      images: row.image ? [typeof row.image === 'string' ? JSON.parse(row.image) : row.image] : [],
    }));
    const total = Number(countRows[0]?.total ?? 0);

    return NextResponse.json({
      data: items,
      pagination: { page, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) },
      filters: {
        q, category, subcategory, province, district, city,
        minPrice: minPrice ?? null, maxPrice: maxPrice ?? null, condition,
        sort, verified, dateFrom, dateTo, page, limit: pageSize,
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/listings failed', error);
    return jsonError('Unable to load listings right now.', 500);
  }
}

export async function POST(request: NextRequest) {
  const user = await getActiveUser();
  const userId = user?.id;
  if (!userId) return jsonError('Sign in with an active account to publish a free ad.', 401);

  const writtenFiles: string[] = [];
  try {
    const formData = await request.formData();
    const dataField = formData.get('data');
    if (typeof dataField !== 'string') return jsonError('Listing details are missing.', 400);

    let raw: unknown;
    try { raw = JSON.parse(dataField); } catch { return jsonError('Listing details must be valid JSON.', 400); }
    const parsed = listingInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please check the listing details.', details: parsed.error.flatten() }, { status: 422 });
    }
    const input = parsed.data;
    const validDistricts = DISTRICTS_BY_PROVINCE[input.province];
    if (!validDistricts || !validDistricts.includes(input.district)) return jsonError('Choose a district that belongs to the selected province.', 422);

    const subcategories = await queryRows(
      `SELECT CAST(sc.id AS CHAR) AS id, CAST(sc.category_id AS CHAR) AS categoryId,
          sc.attribute_schema AS attributeSchema, c.name AS categoryName, c.slug AS categorySlug,
          sc.name AS subcategoryName, sc.slug AS subcategorySlug
        FROM subcategories sc JOIN categories c ON c.id = sc.category_id
        WHERE sc.id = ? AND sc.category_id = ? AND sc.is_active = TRUE AND c.is_active = TRUE LIMIT 1`,
      [input.subcategoryId, input.categoryId],
    );
    const subcategory = subcategories[0];
    if (!subcategory) return jsonError('Choose a valid category and subcategory.', 422);

    const conditionError = validateListingCondition(subcategory.categorySlug, input.condition);
    if (conditionError) return jsonError(conditionError, 422);
    const isLandListing = subcategory.categorySlug === 'property' && subcategory.subcategorySlug === 'land';
    const schema = Array.isArray(subcategory.attributeSchema) ? subcategory.attributeSchema : [];
    const attributeError = validateListingAttributes(schema, input.dynamicAttributes, isLandListing);
    if (attributeError) return jsonError(attributeError, 422);

    const [membershipRows, historyRows] = await Promise.all([
      queryRows('SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1', [userId]),
      queryRows(`SELECT COUNT(*) AS postsThisMonth FROM listing_post_history
        WHERE user_id = ? AND posted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
          AND posted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)`,
      [userId]),
    ]);
    const postingLimit = membershipRows[0]?.status === 'APPROVED' ? 20 : 5;
    const postsThisMonth = Number(historyRows[0]?.postsThisMonth ?? 0);
    if (postsThisMonth >= postingLimit) return monthlyQuotaError(postingLimit, postsThisMonth);

    const files = formData.getAll('images').filter((value): value is File => typeof File !== 'undefined' && value instanceof File && value.size > 0);
    if (files.length < 1) return jsonError('Add at least one photo to publish your ad.', 422);
    const isMember = membershipRows[0]?.status === 'APPROVED';
    const imageLimit = isMember ? MEMBER_IMAGE_LIMIT : NORMAL_IMAGE_LIMIT;
    if (files.length > imageLimit) return jsonError(`Upload no more than ${imageLimit} photos${isMember ? ' for a member ad' : ''}.`, 422);

    const preparedFiles: { buffer: Buffer; extension: string }[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) return jsonError(`Each photo must be ${Math.floor(MAX_FILE_BYTES / (1024 * 1024))} MB or smaller.`, 413);
      const buffer = Buffer.from(await file.arrayBuffer());
      const detected = await fileTypeFromBuffer(buffer);
      if (!detected || !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime) || !isWatermarkFormat(detected.ext)) {
        return jsonError('Photos must be valid JPEG, PNG, or WebP images.', 415);
      }
      try {
        await assertImageIsAllowed(buffer);
      } catch (error) {
        if (error instanceof AdultImageDetectedError) {
          try {
            const violation = await recordAdultImageViolation(userId);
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
      let watermarked: Buffer;
      try {
        watermarked = await watermarkImage(buffer, detected.ext);
      } catch (error) {
        console.error('Uploaded image could not be watermarked.', error);
        return jsonError('One of the uploaded images could not be processed. Please try a different image.', 415);
      }
      preparedFiles.push({ buffer: watermarked, extension: detected.ext });
    }

    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? '.uploads');
    await mkdir(uploadDir, { recursive: true });
    const imageRecords: { url: string; altText: string; sortOrder: number }[] = [];
    for (let index = 0; index < preparedFiles.length; index++) {
      const prepared = preparedFiles[index];
      const fileName = `${randomUUID()}.${prepared.extension}`;
      const fullPath = path.join(uploadDir, fileName);
      await writeFile(fullPath, prepared.buffer, { flag: 'wx' });
      writtenFiles.push(fullPath);
      imageRecords.push({ url: `/api/media/${fileName}`, altText: input.title, sortOrder: index });
    }

    const slug = `${slugify(input.title)}-${randomUUID().slice(0, 8)}`;
    const publishResult = await withTransaction(async (connection) => {
      const [userRows] = await connection.execute(
        'SELECT id FROM users WHERE id = ? AND is_active = TRUE FOR UPDATE',
        [userId],
      );
      if (!Array.isArray(userRows) || userRows.length === 0) return { kind: 'inactive' as const };

      const [membershipRows] = await connection.execute(
        'SELECT status FROM membership_requests WHERE user_id = ? LIMIT 1 FOR UPDATE',
        [userId],
      );
      const membership = Array.isArray(membershipRows) ? membershipRows[0] as { status: string } | undefined : undefined;
      const limit = membership?.status === 'APPROVED' ? 20 : 5;
      const [historyRows] = await connection.execute(
        `SELECT COUNT(*) AS postsThisMonth FROM listing_post_history
         WHERE user_id = ? AND posted_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
           AND posted_at < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)`,
        [userId],
      );
      const used = Number(Array.isArray(historyRows) ? (historyRows[0] as { postsThisMonth: number } | undefined)?.postsThisMonth ?? 0 : 0);
      if (used >= limit) return { kind: 'limit' as const, limit, used };

      await connection.execute(
        `UPDATE users SET phone_number = ?, whatsapp_number = ? WHERE id = ?`,
        [input.contactPhone, input.allowWhatsApp ? input.contactPhone : null, userId],
      );
      const [inserted] = await connection.execute(
        `INSERT INTO listings
          (user_id, category_id, subcategory_id, title, slug, description, price, item_condition,
           province, district, city, latitude, longitude, dynamic_attributes, status, show_phone, contact_preference, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', TRUE, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 MONTH))`,
        [
          userId, input.categoryId, input.subcategoryId, input.title, slug, input.description,
          input.price ?? null, input.condition, input.province, input.district, input.city,
          input.latitude ?? null, input.longitude ?? null, JSON.stringify(input.dynamicAttributes),
          input.allowWhatsApp ? 'BOTH' : 'PHONE',
        ],
      );
      const id = String((inserted as ResultSetHeader).insertId);
      await connection.execute(
        'INSERT INTO listing_post_history (user_id, listing_id, posted_at) VALUES (?, ?, CURRENT_TIMESTAMP)',
        [userId, id],
      );
      for (const field of schema) {
        if (!field || typeof field !== 'object' || !('key' in field)) continue;
        const attribute = field as { key: string; type?: string };
        const value = input.dynamicAttributes[attribute.key];
        if (value == null || String(value).trim() === '') continue;
        const numericValue = attribute.type === 'number' ? Number(value) : null;
        await connection.execute(
          `INSERT INTO listing_attribute_values
            (listing_id, attribute_key, text_value, numeric_value)
           VALUES (?, ?, ?, ?)`,
          [id, attribute.key, String(value).trim().slice(0, 255), numericValue],
        );
      }
      for (const image of imageRecords) {
        await connection.execute(
          `INSERT INTO listing_images (listing_id, image_url, alt_text, display_order, is_cover)
           VALUES (?, ?, ?, ?, ?)`,
          [id, image.url, image.altText, image.sortOrder, image.sortOrder === 0],
        );
      }
      return { kind: 'created' as const, id };
    });
    if (publishResult.kind === 'inactive') {
      await Promise.all(writtenFiles.map((file) => unlink(file).catch(() => undefined)));
      return jsonError('Your account is inactive. Sign in with an active account to publish an ad.', 401);
    }
    if (publishResult.kind === 'limit') {
      await Promise.all(writtenFiles.map((file) => unlink(file).catch(() => undefined)));
      return monthlyQuotaError(publishResult.limit, publishResult.used);
    }
    const listingId = publishResult.id;
    const listing = {
      id: listingId, title: input.title, slug, description: input.description,
      price: input.price ?? null, condition: input.condition, province: input.province,
      district: input.district, city: input.city, latitude: input.latitude ?? null,
      longitude: input.longitude ?? null, dynamicAttributes: input.dynamicAttributes,
      status: 'ACTIVE', createdAt: new Date().toISOString(),
      contactPhone: input.contactPhone, allowWhatsApp: input.allowWhatsApp,
      category: { name: subcategory.categoryName, slug: subcategory.categorySlug },
      subcategory: { name: subcategory.subcategoryName, slug: subcategory.subcategorySlug },
      images: imageRecords,
    };

    return NextResponse.json({ data: listing, message: 'Your free ad is live.' }, { status: 201 });
  } catch (error) {
    await Promise.all(writtenFiles.map((file) => unlink(file).catch(() => undefined)));
    console.error('POST /api/listings failed', error);
    return jsonError('We could not publish this ad. Please try again.', 500);
  }
}
