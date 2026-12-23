import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveUser } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const startSchema = z.object({ listingId: z.string().regex(/^\d+$/).max(20) });

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view your messages.' }, { status: 401 });
    const rows = await queryRows(`SELECT CAST(c.id AS CHAR) AS id, CAST(l.id AS CHAR) AS listingId,
        l.slug AS listingSlug, l.title AS listingTitle,
        CASE WHEN c.buyer_id = ? THEN seller.full_name ELSE buyer.full_name END AS otherName,
        CASE WHEN c.buyer_id = ? THEN seller.id ELSE buyer.id END AS otherUserId,
        latest.body AS lastMessage, latest.sender_id AS lastSenderId, latest.created_at AS lastMessageAt,
        (SELECT COUNT(*) FROM messages unread
         WHERE unread.conversation_id = c.id AND unread.sender_id <> ? AND unread.read_at IS NULL) AS unreadCount
      FROM conversations c
      JOIN listings l ON l.id = c.listing_id AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
      JOIN users buyer ON buyer.id = c.buyer_id
      JOIN users seller ON seller.id = c.seller_id
      LEFT JOIN messages latest ON latest.id = (
        SELECT recent.id FROM messages recent WHERE recent.conversation_id = c.id
        ORDER BY recent.created_at DESC, recent.id DESC LIMIT 1
      )
      WHERE c.buyer_id = ? OR c.seller_id = ?
      ORDER BY COALESCE(latest.created_at, c.created_at) DESC, c.id DESC`,
    [user.id, user.id, user.id, user.id, user.id]);
    return NextResponse.json({
      data: rows.map((row) => ({
        id: String(row.id),
        listingId: String(row.listingId),
        listingSlug: row.listingSlug,
        listingTitle: row.listingTitle,
        otherName: row.otherName,
        otherUserId: String(row.otherUserId),
        lastMessage: row.lastMessage ?? '',
        lastMessageAt: row.lastMessageAt ? new Date(row.lastMessageAt).toISOString() : null,
        isLastMessageMine: row.lastSenderId != null && String(row.lastSenderId) === user.id,
        unreadCount: Number(row.unreadCount),
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/messages failed', error);
    return NextResponse.json({ error: 'Unable to load your messages.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to message a seller.' }, { status: 401 });
    const parsed = startSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'A valid listing is required.' }, { status: 422 });

    const result = await withTransaction(async (connection) => {
      const [listingRows] = await connection.execute(
        'SELECT CAST(user_id AS CHAR) AS sellerId FROM listings WHERE id = ? AND status = ? AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP) FOR UPDATE',
        [parsed.data.listingId, 'ACTIVE'],
      );
      const listing = Array.isArray(listingRows) ? listingRows[0] as { sellerId: string } | undefined : undefined;
      if (!listing) return { error: 'This listing is unavailable.' as const };
      if (String(listing.sellerId) === user.id) return { error: 'You cannot message yourself about your own listing.' as const };

      const sendListingIntro = async (conversationId: string) => {
        const [imageRows] = await connection.execute(
          `SELECT image_url AS imageUrl FROM listing_images
           WHERE listing_id = ? ORDER BY is_cover DESC, display_order, id LIMIT 1`,
          [parsed.data.listingId],
        );
        const image = Array.isArray(imageRows) ? imageRows[0] as { imageUrl: string } | undefined : undefined;
        await connection.execute(
          'INSERT INTO messages (conversation_id, sender_id, body, image_url) VALUES (?, ?, ?, ?)',
          [conversationId, user.id, "I'm interested in this listing.", image?.imageUrl ?? null],
        );
      };

      const [existingRows] = await connection.execute(
        'SELECT CAST(id AS CHAR) AS id FROM conversations WHERE listing_id = ? AND buyer_id = ? LIMIT 1 FOR UPDATE',
        [parsed.data.listingId, user.id],
      );
      const existing = Array.isArray(existingRows) ? existingRows[0] as { id: string } | undefined : undefined;
      if (existing) {
        const [messageRows] = await connection.execute(
          'SELECT id FROM messages WHERE conversation_id = ? LIMIT 1',
          [existing.id],
        );
        if (Array.isArray(messageRows) && messageRows.length === 0) await sendListingIntro(String(existing.id));
        return { id: String(existing.id), created: false };
      }

      const [inserted] = await connection.execute(
        'INSERT INTO conversations (listing_id, buyer_id, seller_id) VALUES (?, ?, ?)',
        [parsed.data.listingId, user.id, listing.sellerId],
      );
      const conversationId = String((inserted as { insertId: string | number }).insertId);
      await sendListingIntro(conversationId);
      return { id: conversationId, created: true };
    });

    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ conversationId: result.id }, { status: result.created ? 201 : 200 });
  } catch (error) {
    console.error('POST /api/messages failed', error);
    return NextResponse.json({ error: 'Unable to start this conversation.' }, { status: 500 });
  }
}
