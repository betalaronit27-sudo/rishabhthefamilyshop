import { NextRequest, NextResponse } from 'next/server';
import { addMessage, readMessages, writeMessages } from '@/lib/message-store';
import { isOwnerRequest, isSameOriginRequest } from '@/lib/owner-auth';
import { clientIp, rateLimit, sanitizedJson } from '@/lib/request-security';
import { contactMessageSchema, validationErrorResponse } from '@/lib/route-schemas';

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 60 * 1000;

export async function GET(request: NextRequest) {
  if (!await isOwnerRequest(request)) {
    return NextResponse.json({ message: 'Owner access required.' }, { status: 403 });
  }

  try {
    return NextResponse.json(await readMessages());
  } catch (error) {
    console.error('Error in /api/messages:', error);
    return NextResponse.json({ message: 'Failed to get messages.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const limit = rateLimit(`messages:${clientIp(req)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { message: 'Too many message attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  try {
    const body = await sanitizedJson(req);
    const parsed = contactMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
    }

    const newMessage = await addMessage(parsed.data);
    return NextResponse.json({ success: true, message: 'Message saved.', data: newMessage });
  } catch (error) {
    console.error('Error in POST /api/messages:', error);
    return NextResponse.json({ message: 'Failed to save message.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 });
  }

  if (!await isOwnerRequest(req)) {
    return NextResponse.json({ message: 'Owner access required.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const messageId = searchParams.get('id');

    if (!messageId) {
      return NextResponse.json({ message: 'Message ID is required.' }, { status: 400 });
    }

    const messages = await readMessages();
    const updatedMessages = messages.filter((message) => message.id !== messageId);
    await writeMessages(updatedMessages);

    return NextResponse.json({ message: 'Message deleted successfully.', messages: updatedMessages });
  } catch (error) {
    console.error('Error in DELETE /api/messages:', error);
    return NextResponse.json({ message: 'Failed to delete message.' }, { status: 500 });
  }
}
