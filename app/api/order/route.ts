import { NextResponse } from 'next/server';
import { CheckoutOrderError, placeCheckoutOrder } from '../../../lib/checkout-order';
import { checkoutOrderSchema, validationErrorResponse } from '@/lib/route-schemas';
import { clientIp, rateLimit } from '@/lib/request-security';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 20;
const WINDOW_MS = 60 * 1000;

export async function POST(request: NextRequest) {
  const limit = rateLimit(`order:${clientIp(request)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many order attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = checkoutOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
    }

    const result = await placeCheckoutOrder(parsed.data);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Order route error:', error);

    if (error instanceof CheckoutOrderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: 'Failed to place order.' }, { status: 500 });
  }
}
