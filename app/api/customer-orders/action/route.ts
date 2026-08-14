import { NextResponse } from 'next/server';
import { cancelShipment, createReturnShipment } from '../../../../src/components/shipmozo';
import { readOrders, replaceOrder } from '../../../../lib/order-store';
import { refundRazorpayPayment } from '../../../../lib/razorpay-refund';
import { publicCustomerOrder } from '../../../../lib/customer-order-public';
import { getProducts, replaceProducts } from '../../../../lib/product-store';
import { restoreInventoryForItems } from '../../../../lib/inventory-stock';

const RETURN_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function contactMatches(order: Awaited<ReturnType<typeof readOrders>>[number], email: string, phone: string) {
  return (!!email && order.customerEmail.trim().toLowerCase() === email.toLowerCase()) ||
    (!!phone && (order.customerPhone || '').trim() === phone);
}

async function refundIfNeeded(order: Awaited<ReturnType<typeof readOrders>>[number]) {
  if (order.paymentMethod !== 'prepaid') {
    return undefined;
  }

  const providerResponse = await refundRazorpayPayment(order.payment, order.total);
  return providerResponse
    ? { status: 'processed', completedAt: new Date().toISOString(), providerResponse }
    : { status: 'skipped', completedAt: new Date().toISOString(), error: 'No Razorpay payment ID found.' };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orderId = clean(body.orderId);
    const action = clean(body.action);
    const reason = clean(body.reason) || 'Requested by customer';
    const email = clean(body.email);
    const phone = clean(body.phone);

    if (!orderId || !['cancel', 'return'].includes(action)) {
      return NextResponse.json({ error: 'Invalid order action.' }, { status: 400 });
    }

    const orders = await readOrders();
    const order = orders.find((item) => item.id === orderId);

    if (!order || !contactMatches(order, email, phone)) {
      return NextResponse.json({ error: 'Order not found for these customer details.' }, { status: 404 });
    }

    const now = new Date();
    const currentLifecycle = order.lifecycleStatus || 'placed';

    if (currentLifecycle === 'cancelled') {
      return NextResponse.json({ error: 'This order is already cancelled.' }, { status: 400 });
    }

    if (action === 'cancel') {
      if (order.status === 'finished') {
        return NextResponse.json({ error: 'Delivered orders cannot be cancelled. Use return within 3 days of delivery.' }, { status: 400 });
      }

      let shipmozoResult: unknown = null;
      let shipmozoError: string | undefined;
      try {
        shipmozoResult = await cancelShipment(order.id, reason);
      } catch (error) {
        shipmozoError = error instanceof Error ? error.message : 'Shipmozo cancellation failed.';
      }

      let refundResult: Awaited<ReturnType<typeof refundIfNeeded>> | undefined;
      try {
        refundResult = await refundIfNeeded(order);
      } catch (error) {
        refundResult = {
          status: 'failed',
          completedAt: now.toISOString(),
          error: error instanceof Error ? error.message : 'Razorpay refund failed.',
        };
      }

      let updatedOrder = await replaceOrder({
        ...order,
        lifecycleStatus: 'cancelled',
        cancellation: {
          status: shipmozoError ? 'cancelled_locally' : 'cancelled',
          reason,
          requestedAt: now.toISOString(),
          completedAt: now.toISOString(),
          error: shipmozoError,
          providerResponse: shipmozoResult,
        },
        refund: refundResult,
      });

      let restoredProducts: Awaited<ReturnType<typeof getProducts>> | undefined;
      let stockRestoreError: string | undefined;
      try {
        const products = await getProducts();
        restoredProducts = await replaceProducts(restoreInventoryForItems(products, order.items));
      } catch (error) {
        stockRestoreError = error instanceof Error ? error.message : 'Stock restoration failed.';
        updatedOrder = await replaceOrder({
          ...updatedOrder,
          cancellation: {
            ...updatedOrder.cancellation,
            stockRestore: {
              status: 'failed',
              attemptedAt: new Date().toISOString(),
              error: stockRestoreError,
            },
          },
        });
      }

      if (restoredProducts) {
        updatedOrder = await replaceOrder({
          ...updatedOrder,
          cancellation: {
            ...updatedOrder.cancellation,
            stockRestore: {
              status: 'restored',
              completedAt: new Date().toISOString(),
            },
          },
        });
      }

      return NextResponse.json({
        order: publicCustomerOrder(updatedOrder),
        products: restoredProducts,
        stockRestored: Boolean(restoredProducts),
        stockRestoreError,
      });
    }

    if (order.status !== 'finished' || !order.finishedAt) {
      return NextResponse.json({ error: 'Returns are available after delivery only.' }, { status: 400 });
    }

    const deliveredAt = new Date(order.finishedAt);
    if (Number.isNaN(deliveredAt.getTime()) || now.getTime() - deliveredAt.getTime() > RETURN_WINDOW_MS) {
      return NextResponse.json({ error: 'Return window expired. Orders cannot be returned after 3 days from delivery.' }, { status: 400 });
    }

    if (currentLifecycle === 'return_requested' || currentLifecycle === 'returned') {
      return NextResponse.json({ error: 'A return is already active for this order.' }, { status: 400 });
    }

    let shipmozoResult: unknown = null;
    let shipmozoError: string | undefined;
    try {
      shipmozoResult = await createReturnShipment(order.id, reason);
    } catch (error) {
      shipmozoError = error instanceof Error ? error.message : 'Shipmozo return request failed.';
    }

    let refundResult: Awaited<ReturnType<typeof refundIfNeeded>> | undefined;
    try {
      refundResult = await refundIfNeeded(order);
    } catch (error) {
      refundResult = {
        status: 'failed',
        completedAt: now.toISOString(),
        error: error instanceof Error ? error.message : 'Razorpay refund failed.',
      };
    }

    const updatedOrder = await replaceOrder({
      ...order,
      lifecycleStatus: 'return_requested',
      returnRequest: {
        status: shipmozoError ? 'requested_locally' : 'requested',
        reason,
        requestedAt: now.toISOString(),
        error: shipmozoError,
        providerResponse: shipmozoResult,
      },
      refund: refundResult,
    });

    return NextResponse.json({ order: publicCustomerOrder(updatedOrder) });
  } catch (error) {
    console.error('Customer order action error:', error);
    return NextResponse.json({ error: 'Failed to update order.' }, { status: 500 });
  }
}
