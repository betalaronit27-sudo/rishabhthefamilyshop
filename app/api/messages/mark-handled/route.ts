import { NextRequest, NextResponse } from 'next/server';
import { readMessages, writeMessages } from '@/lib/message-store';
import { isOwnerRequest, isSameOriginRequest } from '@/lib/owner-auth';

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 });
  }

  if (!await isOwnerRequest(req)) {
    return NextResponse.json({ message: 'Owner access required.' }, { status: 403 });
  }

  try {
    const { messageId } = await req.json();
    const messages = await readMessages();
    const updatedMessages = messages.map((message) =>
      message.id === messageId ? { ...message, status: 'handled' as const } : message
    );

    await writeMessages(updatedMessages);

    return NextResponse.json({ message: 'Message marked as handled.', messages: updatedMessages });
  } catch (error) {
    console.error('Error in /api/messages/mark-handled:', error);
    return NextResponse.json({ message: 'Failed to mark message as handled.' }, { status: 500 });
  }
}
