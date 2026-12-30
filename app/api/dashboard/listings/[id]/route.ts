import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveUser } from '@/lib/auth';
import { DISTRICTS_BY_PROVINCE } from '@/lib/locations';
import { execute, queryRows, withTransaction } from '@/lib/mysql';
import { listingInputSchema, validateListingAttributes, validateListingCondition } from '@/lib/listing-schema';

const paramsSchema = z.object({ id: z.string().regex(/^\d+$/).max(20) });
const statusSchema = z.object({ status: z.enum(['ACTIVE', 'SOLD']) });

type RouteContext = { params: { id: string } };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to edit your listings.' }, { status: 401 });
  const id = paramsSchema.safeParse(params);
  if (!id.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
  try {
    const rows = await queryRows(`SELECT CAST(l.id AS CHAR) AS id, CAST(l.category_id AS CHAR) AS categoryId,
        CAST(l.subcategory_id AS CHAR) AS subcategoryId, l.title, l.description, l.price,
        l.item_condition AS \`condition\`, l.province, l.district, l.city,
        l.dynamic_attributes AS dynamicAttributes, l.contact_preference AS contactPreference,
        COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone
      FROM listings l JOIN users u ON u.id = l.user_id
      WHERE l.id = ? AND l.user_id = ? AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
      LIMIT 1`, [id.data.id, user.id]);
    const listing = rows[0];
    if (!listing) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    const images = await queryRows(`SELECT CAST(id AS CHAR) AS id, image_url AS url, alt_text AS altText
      FROM listing_images WHERE listing_id = ? ORDER BY is_cover DESC, display_order, id`, [id.data.id]);
    return NextResponse.json({
      data: {
        ...listing,
        price: listing.price == null ? null : Number(listing.price),
        allowWhatsApp: ['WHATSAPP', 'BOTH'].includes(listing.contactPreference),
        images,
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/dashboard/listings/[id] failed', error);
    return NextResponse.json({ error: 'Unable to load this listing for editing.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to edit your listings.' }, { status: 401 });
  const id = paramsSchema.safeParse(params);
  if (!id.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
  try {
    const parsed = listingInputSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Please check the listing details.' }, { status: 422 });
    const input = parsed.data;
    const validDistricts = DISTRICTS_BY_PROVINCE[input.province];
    if (!validDistricts || !validDistricts.includes(input.district)) {
      return NextResponse.json({ error: 'Choose a district that belongs to the selected province.' }, { status: 422 });
    }

    const subcategories = await queryRows(`SELECT sc.attribute_schema AS attributeSchema,
        c.slug AS categorySlug, sc.slug AS subcategorySlug
      FROM subcategories sc JOIN categories c ON c.id = sc.category_id
      WHERE sc.id = ? AND sc.category_id = ? AND sc.is_active = TRUE AND c.is_active = TRUE LIMIT 1`,
    [input.subcategoryId, input.categoryId]);
    const subcategory = subcategories[0];
    if (!subcategory) return NextResponse.json({ error: 'Choose a valid category and subcategory.' }, { status: 422 });
    const conditionError = validateListingCondition(subcategory.categorySlug, input.condition);
    if (conditionError) return NextResponse.json({ error: conditionError }, { status: 422 });
    const schema = Array.isArray(subcategory.attributeSchema) ? subcategory.attributeSchema : [];
    const isLandListing = subcategory.categorySlug === 'property' && subcategory.subcategorySlug === 'land';
    const attributeError = validateListingAttributes(schema, input.dynamicAttributes, isLandListing);
    if (attributeError) return NextResponse.json({ error: attributeError }, { status: 422 });

    const updated = await withTransaction(async (connection) => {
      const [ownedListings] = await connection.execute(
        'SELECT id FROM listings WHERE id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) FOR UPDATE',
        [id.data.id, user.id],
      );
      if (!Array.isArray(ownedListings) || ownedListings.length === 0) return false;
      await connection.execute(
        `UPDATE users SET phone_number = ?, whatsapp_number = ? WHERE id = ?`,
        [input.contactPhone, input.allowWhatsApp ? input.contactPhone : null, user.id],
      );
      await connection.execute(
        `UPDATE listings SET category_id = ?, subcategory_id = ?, title = ?, description = ?,
          price = ?, item_condition = ?, province = ?, district = ?, city = ?,
          dynamic_attributes = ?, contact_preference = ?
         WHERE id = ? AND user_id = ?`,
        [
          input.categoryId, input.subcategoryId, input.title, input.description,
          input.price ?? null, input.condition, input.province, input.district, input.city,
          JSON.stringify(input.dynamicAttributes), input.allowWhatsApp ? 'BOTH' : 'PHONE',
          id.data.id, user.id,
        ],
      );
      await connection.execute('DELETE FROM listing_attribute_values WHERE listing_id = ?', [id.data.id]);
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
          [id.data.id, attribute.key, String(value).trim().slice(0, 255), numericValue],
        );
      }
      return true;
    });
    if (!updated) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error('PUT /api/dashboard/listings/[id] failed', error);
    return NextResponse.json({ error: 'Unable to update this listing.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to manage your listings.' }, { status: 401 });
  const id = paramsSchema.safeParse(params);
  if (!id.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
  try {
    const parsed = statusSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Choose a valid listing status.' }, { status: 422 });
    const result = await execute(
      'UPDATE listings SET status = ? WHERE id = ? AND user_id = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)',
      [parsed.data.status, id.data.id, user.id],
    );
    if (!result.affectedRows) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    return NextResponse.json({ status: parsed.data.status });
  } catch (error) {
    console.error('PATCH /api/dashboard/listings/[id] failed', error);
    return NextResponse.json({ error: 'Unable to update this listing.' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const user = await getActiveUser();
  if (!user) return NextResponse.json({ error: 'Sign in to manage your listings.' }, { status: 401 });
  const id = paramsSchema.safeParse(params);
  if (!id.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
  try {
    const result = await execute('DELETE FROM listings WHERE id = ? AND user_id = ?', [id.data.id, user.id]);
    if (!result.affectedRows) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/dashboard/listings/[id] failed', error);
    return NextResponse.json({ error: 'Unable to delete this listing.' }, { status: 500 });
  }
}
