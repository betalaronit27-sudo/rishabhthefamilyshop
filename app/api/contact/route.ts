import nodemailer from 'nodemailer';
import { NextResponse } from 'next/server';
import { addMessage } from '@/lib/message-store';
import { clientIp, rateLimit, sanitizedJson } from '@/lib/request-security';
import { contactMessageSchema, validationErrorResponse } from '@/lib/route-schemas';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 60 * 1000;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request: NextRequest) {
  const limit = rateLimit(`contact:${clientIp(request)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many contact attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  try {
    const body = await sanitizedJson(request);
    const parsed = contactMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
    }

    const { name, email, phone, orderNo, message } = parsed.data;
    const savedMessage = await addMessage({ name, email, phone, orderNo, message });

    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASSWORD;
    const adminEmail = process.env.ADMIN_EMAIL || 'rishabhthefamilyshop2010@gmail.com';

    if (smtpHost && smtpUser && smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from: smtpUser,
          to: adminEmail,
          subject: `New message from ${name} via website`,
          text: `Name: ${name}\nEmail: ${email || 'N/A'}\nPhone: ${phone || 'N/A'}\nOrder: ${orderNo || 'N/A'}\n\n${message}`,
          html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p><p><strong>Email:</strong> ${escapeHtml(email || 'N/A')}</p><p><strong>Phone:</strong> ${escapeHtml(phone || 'N/A')}</p><p><strong>Order:</strong> ${escapeHtml(orderNo || 'N/A')}</p><p><strong>Message:</strong></p><p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>`,
          replyTo: email || undefined,
        });
      } catch (error) {
        console.error('Contact email notification failed:', error);
      }
    }

    return NextResponse.json({ success: true, message: 'Message sent successfully.', data: savedMessage });
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json({ error: 'Failed to save message.' }, { status: 500 });
  }
}
