import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';
import { validateCheckoutContactAndAddress } from '../../../lib/checkout-validation';
import { verifyCheckoutToken } from '../../../lib/checkout-verification';
import { createRazorpayOrderSchema, validationErrorResponse } from '@/lib/route-schemas';
import { clientIp, rateLimit } from '@/lib/request-security';
import type { NextRequest } from 'next/server';

const MAX_ATTEMPTS = 12;
const WINDOW_MS = 60 * 1000;

function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID?.trim();
  const key_secret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials are not configured.');
  }

  if (!/^rzp_(test|live)_/.test(key_id)) {
    throw new Error('Razorpay key ID format is invalid.');
  }

  return new Razorpay({ key_id, key_secret });
}

function getStatusCode(error: unknown) {
  if (typeof error === 'object' && error && 'statusCode' in error) {
    const statusCode = Number((error as { statusCode?: unknown }).statusCode);
    return Number.isInteger(statusCode) ? statusCode : null;
  }

  return null;
}

function validateOrderPreflight(order: unknown, amount: number) {
  if (!order || typeof order !== 'object') {
    return null;
  }

  const orderData = order as {
    customerName?: unknown;
    customerEmail?: unknown;
    customerPhone?: unknown;
    shippingAddress?: unknown;
    items?: unknown;
    total?: unknown;
    checkoutVerificationToken?: unknown;
  };
  const contactValidation = validateCheckoutContactAndAddress({
    customerName: orderData.customerName,
    customerEmail: orderData.customerEmail,
    customerPhone: orderData.customerPhone,
    shippingAddress: orderData.shippingAddress && typeof orderData.shippingAddress === 'object'
      ? orderData.shippingAddress
      : undefined,
  });

  if (!contactValidation.valid) {
    return contactValidation.message;
  }

  if (!verifyCheckoutToken(
    orderData.checkoutVerificationToken,
    contactValidation.normalized.customerEmail,
    contactValidation.normalized.customerPhone
  )) {
    return 'Please verify your checkout email before payment.';
  }

  if (!Array.isArray(orderData.items) || orderData.items.length === 0 || typeof orderData.total !== 'number') {
    return 'Missing order details.';
  }

  const computedTotal = orderData.items.reduce((sum, item) => {
    if (!item || typeof item !== 'object') {
      return Number.NaN;
    }

    const cartItem = item as { price?: unknown; quantity?: unknown };
    const price = Number(cartItem.price);
    const quantity = Number(cartItem.quantity);

    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity <= 0) {
      return Number.NaN;
    }

    return sum + price * quantity;
  }, 0);

  if (!Number.isFinite(computedTotal) || Math.abs(computedTotal - orderData.total) > 0.01) {
    return 'Cart total changed. Please refresh and try again.';
  }

  if (Math.round(computedTotal * 100) !== amount) {
    return 'Payment amount does not match the cart total.';
  }

  return null;
}

export async function POST(request: NextRequest) {
  const limit = rateLimit(`create-order:${clientIp(request)}`, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) {
    return NextResponse.json(
      { error: 'Too many payment attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(WINDOW_MS / 1000)) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = createRazorpayOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(validationErrorResponse(parsed.error), { status: 400 });
    }

    const { amount, currency, order: checkoutOrder } = parsed.data;
    const receipt = parsed.data.receipt || `receipt_${Date.now()}`;

    const orderError = validateOrderPreflight(checkoutOrder, amount);
    if (orderError) {
      return NextResponse.json({ error: orderError }, { status: 400 });
    }

    const order = await getRazorpayClient().orders.create({
      amount,
      currency,
      receipt,
    });

    return NextResponse.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.error('Razorpay create-order error:', error);
    const statusCode = getStatusCode(error);
    const message = error instanceof Error ? error.message : '';

    if (message === 'Razorpay credentials are not configured.' || message === 'Razorpay key ID format is invalid.') {
      return NextResponse.json({ error: message }, { status: 500 });
    }

    if (statusCode === 401) {
      return NextResponse.json({
        error: 'Payment provider authentication failed. Please contact support.',
      }, { status: 401 });
    }

    return NextResponse.json({ error: 'Failed to create Razorpay order.' }, { status: 500 });
  }
}
