import { NextResponse } from 'next/server';
import { addProductReview } from '../../../lib/product-store';
import { readOrders } from '../../../lib/order-store';
import type { ProductReview } from '../../../src/components/store/useStore';

type OrderItem = {
  id?: string;
  name?: string;
};

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function contactMatches(order: Awaited<ReturnType<typeof readOrders>>[number], email: string, phone: string) {
  return (!!email && order.customerEmail.trim().toLowerCase() === email.toLowerCase()) ||
    (!!phone && (order.customerPhone || '').trim() === phone);
}

function findPurchasedItem(order: Awaited<ReturnType<typeof readOrders>>[number], productId: string) {
  return (Array.isArray(order.items) ? order.items : []).find((item) => {
    const orderItem = item as OrderItem;
    return orderItem.id === productId;
  }) as OrderItem | undefined;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orderId = clean(body.orderId);
    const productId = clean(body.productId);
    const email = clean(body.email);
    const phone = clean(body.phone);
    const experience = clean(body.experience);
    const rating = Number(body.rating);

    if (!orderId || !productId || (!email && !phone)) {
      return NextResponse.json({ error: 'Order, product, and checkout contact are required.' }, { status: 400 });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Choose a rating from 1 to 5 stars.' }, { status: 400 });
    }

    if (experience.length < 10) {
      return NextResponse.json({ error: 'Write a little more about your experience.' }, { status: 400 });
    }

    const orders = await readOrders();
    const order = orders.find((item) => item.id === orderId);

    if (!order || !contactMatches(order, email, phone)) {
      return NextResponse.json({ error: 'Order not found for these customer details.' }, { status: 404 });
    }

    if ((order.lifecycleStatus || 'placed') === 'cancelled') {
      return NextResponse.json({ error: 'Cancelled orders cannot be reviewed.' }, { status: 400 });
    }

    const purchasedItem = findPurchasedItem(order, productId);

    if (!purchasedItem) {
      return NextResponse.json({ error: 'This product was not found in that order.' }, { status: 400 });
    }

    const review: ProductReview = {
      id: `${order.id}_${productId}`,
      orderId: order.id,
      productId,
      customerName: order.customerName || 'Verified customer',
      rating,
      experience: experience.slice(0, 800),
      createdAt: new Date().toISOString(),
    };

    const product = await addProductReview(productId, review);

    return NextResponse.json({ product, review });
  } catch (error) {
    console.error('Product review route error:', error);
    return NextResponse.json({ error: 'Failed to save review.' }, { status: 500 });
  }
}
