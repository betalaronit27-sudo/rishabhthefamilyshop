import { NextResponse } from 'next/server';
import { createCheckoutChallenge } from '@/lib/checkout-verification';
import { isValidGmail, isValidIndianPhone } from '@/lib/checkout-validation';
import { clientIp, rateLimit, sanitizedJson } from '@/lib/request-security';
import { checkoutVerificationSendSchema, validationErrorResponse } from '@/lib/route-schemas';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const body = await sanitizedJson(request);
  const parsed = checkoutVerificationSendSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
  }

  const { email, phone } = parsed.data;

  if (!isValidGmail(email) || !isValidIndianPhone(phone)) {
    return NextResponse.json({ error: 'Enter a valid Gmail address and Indian mobile number first.' }, { status: 400 });
  }

  const key = `checkout-otp:${email}:${phone}:${clientIp(request)}`;
  const limit = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many verification codes requested. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  const challenge = await createCheckoutChallenge(email, phone);

  return NextResponse.json({
    ok: true,
    challengeToken: challenge.challengeToken,
    expiresAt: challenge.expiresAt,
    message: 'Verification code sent to your Gmail.',
  });
}
