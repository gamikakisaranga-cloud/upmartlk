import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveUser } from '@/lib/auth';
import { queryRows, withTransaction } from '@/lib/mysql';

export const dynamic = 'force-dynamic';

const conversationIdSchema = z.string().regex(/^\d+$/).max(20);
const messageSchema = z.object({ body: z.string().trim().min(1).max(4000) });
type RouteContext = { params: { conversationId: string } };

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view this conversation.' }, { status: 401 });
    const id = conversationIdSchema.safeParse(params.conversationId);
    if (!id.success) return NextResponse.json({ error: 'A valid conversation is required.' }, { status: 422 });

    const conversations = await queryRows(`SELECT CAST(c.id AS CHAR) AS id, CAST(l.id AS CHAR) AS listingId,
        l.slug AS listingSlug, l.title AS listingTitle,
        CASE WHEN c.buyer_id = ? THEN seller.full_name ELSE buyer.full_name END AS otherName
      FROM conversations c
      JOIN listings l ON l.id = c.listing_id AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)
      JOIN users buyer ON buyer.id = c.buyer_id
      JOIN users seller ON seller.id = c.seller_id
      WHERE c.id = ? AND (c.buyer_id = ? OR c.seller_id = ?) LIMIT 1`,
    [user.id, id.data, user.id, user.id]);
    const conversation = conversations[0];
    if (!conversation) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });

    await withTransaction(async (connection) => {
      await connection.execute(
        'UPDATE messages SET read_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL',
        [id.data, user.id],
      );
    });
    const messages = await queryRows(`SELECT CAST(m.id AS CHAR) AS id, CAST(m.sender_id AS CHAR) AS senderId,
        sender.full_name AS senderName, m.body, m.image_url AS imageUrl, m.created_at AS createdAt
      FROM messages m JOIN users sender ON sender.id = m.sender_id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at DESC, m.id DESC LIMIT 100`,
    [id.data]);

    return NextResponse.json({
      conversation: {
        id: String(conversation.id),
        listingId: String(conversation.listingId),
        listingSlug: conversation.listingSlug,
        listingTitle: conversation.listingTitle,
        otherName: conversation.otherName,
      },
      messages: messages.reverse().map((message) => ({
        id: String(message.id),
        senderId: String(message.senderId),
        senderName: message.senderName,
        body: message.body,
        imageUrl: message.imageUrl,
        createdAt: new Date(message.createdAt).toISOString(),
        isMine: String(message.senderId) === user.id,
      })),
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('GET /api/messages/[conversationId] failed', error);
    return NextResponse.json({ error: 'Unable to load this conversation.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getActiveUser();
    if (!user) return NextResponse.json({ error: 'Sign in to send a message.' }, { status: 401 });
    const id = conversationIdSchema.safeParse(params.conversationId);
    if (!id.success) return NextResponse.json({ error: 'A valid conversation is required.' }, { status: 422 });
    const parsed = messageSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: 'Enter a message of up to 4,000 characters.' }, { status: 422 });

    const sent = await withTransaction(async (connection) => {
      const [rows] = await connection.execute(
        `SELECT c.id FROM conversations c JOIN listings l ON l.id = c.listing_id
         WHERE c.id = ? AND (c.buyer_id = ? OR c.seller_id = ?)
           AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP) FOR UPDATE`,
        [id.data, user.id, user.id],
      );
      if (!Array.isArray(rows) || rows.length === 0) return false;
      await connection.execute(
        'INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)',
        [id.data, user.id, parsed.data.body],
      );
      await connection.execute(
        'UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id.data],
      );
      return true;
    });
    if (!sent) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json({ sent: true }, { status: 201 });
  } catch (error) {
    console.error('POST /api/messages/[conversationId] failed', error);
    return NextResponse.json({ error: 'Unable to send this message.' }, { status: 500 });
  }
}
