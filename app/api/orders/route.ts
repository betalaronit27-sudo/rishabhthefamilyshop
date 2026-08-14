import { NextResponse } from 'next/server';
import { clearOrders, deleteOrder, readOrders, updateOrderStatus } from '../../../lib/order-store';
import { getProducts } from '@/lib/product-store';
import { ownerVisibleOrders } from '@/lib/owner-order-view';
import { isOwnerRequest, isSameOriginRequest } from '@/lib/owner-auth';
import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

async function ownerOrdersResponse(orders?: Awaited<ReturnType<typeof readOrders>>) {
  const sourceOrders = orders || await readOrders();
  const products = await getProducts();
  return ownerVisibleOrders(sourceOrders, products);
}

async function readJsonBody(request: NextRequest) {
  return request.json().catch(() => ({}));
}

export async function GET(request: NextRequest) {
  if (!await isOwnerRequest(request)) {
    return NextResponse.json({ error: 'Owner access required.' }, { status: 403 });
  }

  try {
    const orders = await ownerOrdersResponse();
    return NextResponse.json({ orders });
  } catch (error) {
    console.error('Orders route error:', error);
    return NextResponse.json({ error: 'Failed to load orders.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return NextResponse.json({ error: 'Owner access required.' }, { status: 403 });
  }

  try {
    const { orderId, status } = await readJsonBody(request);

    if (!orderId || !['new', 'finished'].includes(status)) {
      return NextResponse.json({ error: 'Invalid order update.' }, { status: 400 });
    }

    const order = await updateOrderStatus(orderId, status);
    const orders = await ownerOrdersResponse();
    return NextResponse.json({ order, orders });
  } catch (error) {
    console.error('Orders update route error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to update order.';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return NextResponse.json({ error: 'Owner access required.' }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    const clearAll = body.clearAll === true || request.nextUrl.searchParams.get('clearAll') === 'true';
    const orderId = body.orderId || request.nextUrl.searchParams.get('orderId');

    if (clearAll) {
      await clearOrders();
      return NextResponse.json({ success: true, orders: [] });
    }

    if (!orderId) {
      return NextResponse.json({ error: 'Missing order ID.' }, { status: 400 });
    }

    const ordersAfterDelete = await deleteOrder(orderId);
    const orders = await ownerOrdersResponse(ordersAfterDelete);
    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error('Orders delete route error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Failed to delete order.';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
