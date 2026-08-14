import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { CheckoutOrderError, placeCheckoutOrder } from '../../../lib/checkout-order';
import { clientIp, rateLimit } from '@/lib/request-security';
import { validationErrorResponse, verifyRazorpayPaymentSchema } from '@/lib/route-schemas';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 12;
const WINDOW_MS = 60 * 1000;

function signaturesMatch(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected, 'hex');
  const receivedBuffer = Buffer.from(received, 'hex');

  return expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export async function POST(request: NextRequest) {
  const limit = rateLimit(`verify-payment:${clientIp(request)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many payment verification attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = verifyRazorpayPaymentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
    }

    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature, order } = parsed.data;
    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
      return NextResponse.json({ error: 'Razorpay secret is not configured.' }, { status: 500 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!signaturesMatch(expectedSignature, signature)) {
      return NextResponse.json({ error: 'Payment signature verification failed.' }, { status: 400 });
    }

    if (order) {
      try {
        const result = await placeCheckoutOrder(order);
        return NextResponse.json(result);
      } catch (error) {
        if (error instanceof CheckoutOrderError) {
          return NextResponse.json({ error: error.message }, { status: error.status });
        }

        throw error;
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Razorpay verify-payment error:', error);
    return NextResponse.json({ error: 'Failed to verify payment.' }, { status: 500 });
  }
}
