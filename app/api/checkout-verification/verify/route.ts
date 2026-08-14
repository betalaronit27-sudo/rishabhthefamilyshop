import { NextResponse } from 'next/server';
import { verifyCheckoutChallenge } from '@/lib/checkout-verification';
import { clientIp, rateLimit, sanitizedJson } from '@/lib/request-security';
import { checkoutVerificationVerifySchema, validationErrorResponse } from '@/lib/route-schemas';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 8;
const WINDOW_MS = 5 * 60 * 1000;

export async function POST(request: NextRequest) {
  const limit = rateLimit(`checkout-verify:${clientIp(request)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  const body = await sanitizedJson(request);
  const parsed = checkoutVerificationVerifySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
  }

  const { challengeToken, otp } = parsed.data;
  const result = verifyCheckoutChallenge(challengeToken, otp);

  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    verificationToken: result.verificationToken,
    message: 'Checkout contact verified.',
  });
}
