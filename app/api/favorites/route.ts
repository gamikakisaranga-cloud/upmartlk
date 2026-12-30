import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';

const favoriteSchema = z.object({ listingId: z.string().regex(/^\d+$/).max(20) });

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in to save listings.' }, { status: 401 });
  try {
    const parsed = favoriteSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'A valid listing ID is required.' }, { status: 422 });
    const saved = await withTransaction(async (connection) => {
      const [listings] = await connection.execute(
        'SELECT id FROM listings WHERE id = ? AND status = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) FOR UPDATE',
        [parsed.data.listingId, 'ACTIVE'],
      );
      if (!Array.isArray(listings) || listings.length === 0) return null;
      const [deleted] = await connection.execute(
        'DELETE FROM saved_listings WHERE user_id = ? AND listing_id = ?',
        [session.user.id, parsed.data.listingId],
      );
      const deletedCount = (deleted as { affectedRows: number }).affectedRows;
      if (deletedCount > 0) return false;
      await connection.execute(
        'INSERT INTO saved_listings (user_id, listing_id) VALUES (?, ?)',
        [session.user.id, parsed.data.listingId],
      );
      return true;
    });
    if (saved === null) return NextResponse.json({ error: 'This listing is unavailable.' }, { status: 404 });
    return NextResponse.json({ saved }, { status: saved ? 201 : 200 });
  } catch (error) {
    console.error('POST /api/favorites failed', error);
    return NextResponse.json({ error: 'Unable to update saved listings.' }, { status: 500 });
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in to view saved listings.' }, { status: 401 });
  try {
    const rows = await queryRows(`SELECT CAST(l.id AS CHAR) AS id, l.slug, l.title, l.price, l.city,
        l.district, l.created_at AS createdAt, l.item_condition AS \`condition\`,
        l.dynamic_attributes AS dynamicAttributes,
        EXISTS (SELECT 1 FROM membership_requests mr WHERE mr.user_id = l.user_id AND mr.status = 'APPROVED') AS isMember,
        COALESCE(u.whatsapp_number, u.phone_number) AS contactPhone,
        (l.contact_preference IN ('WHATSAPP', 'BOTH')) AS allowWhatsApp,
        c.name AS categoryName, c.slug AS categorySlug, sc.name AS subcategoryName, sc.slug AS subcategorySlug,
        li.image_url AS imageUrl, li.alt_text AS altText
      FROM saved_listings s
      JOIN listings l ON l.id = s.listing_id
      JOIN categories c ON c.id = l.category_id
      JOIN subcategories sc ON sc.id = l.subcategory_id AND sc.category_id = l.category_id
      JOIN users u ON u.id = l.user_id
      LEFT JOIN listing_images li ON li.id = (
        SELECT image.id FROM listing_images image WHERE image.listing_id = l.id
        ORDER BY image.is_cover DESC, image.display_order ASC, image.id ASC LIMIT 1
      )
      WHERE s.user_id = ? AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
      ORDER BY s.created_at DESC`, [session.user.id]);
    const data = rows.map((row) => ({
      listing: {
        id: String(row.id), slug: row.slug, title: row.title,
        price: row.price == null ? null : Number(row.price), city: row.city, district: row.district,
        createdAt: new Date(row.createdAt).toISOString(),
        category: { name: row.categoryName, slug: row.categorySlug },
        subcategory: { name: row.subcategoryName, slug: row.subcategorySlug },
        dynamicAttributes: row.dynamicAttributes,
        isMember: Boolean(row.isMember),
        images: row.imageUrl ? [{ url: row.imageUrl, altText: row.altText }] : [],
        condition: row.condition, contactPhone: row.contactPhone, allowWhatsApp: Boolean(row.allowWhatsApp),
      },
    }));
    return NextResponse.json({ data });
  } catch (error) {
    console.error('GET /api/favorites failed', error);
    return NextResponse.json({ error: 'Unable to load saved listings.' }, { status: 500 });
  }
}
