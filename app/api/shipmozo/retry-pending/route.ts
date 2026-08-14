import { NextResponse } from 'next/server';
import { readOrders, updateOrderShipment, type OrderRecord, type ShipmentState } from '../../../../lib/order-store';
import { createShipment } from '@/src/components/shipmozo';
import { isOwnerRequest, isSameOriginRequest } from '@/lib/owner-auth';
import type { NextRequest } from 'next/server';

interface CartItem {
  id?: string;
  name?: string;
  quantity?: number;
  price?: number;
  selectedSize?: string;
  weight_kg?: number;
  weightKg?: number;
  weight_grams?: number;
  weightGrams?: number;
}

function getPaymentString(payment: unknown, key: string) {
  if (!payment || typeof payment !== 'object') {
    return undefined;
  }

  const value = (payment as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function shipmentStatus(order: OrderRecord) {
  const shipment = order.shipment as ShipmentState | undefined;
  return shipment?.status;
}

function shouldRetry(order: OrderRecord) {
  const status = shipmentStatus(order);
  return !status || status === 'pending' || status === 'failed';
}

function buildShipmentDetails(order: OrderRecord) {
  if (!order.customerPhone || !order.shippingAddress) {
    throw new Error('Order is missing phone or structured shipping address.');
  }

  return {
    order_id: order.id,
    customer_name: order.customerName,
    customer_email: order.customerEmail,
    customer_phone: order.customerPhone,
    customer_address: order.shippingAddress,
    payment_method: order.paymentMethod === 'cod' ? 'cod' as const : 'prepaid' as const,
    items: (order.items as CartItem[]).map((item) => ({
      name: item.name || 'Product',
      quantity: Number(item.quantity || 1),
      price: Number(item.price || 0),
      sku: item.id,
      size: item.selectedSize,
      weight_kg: Number(item.weight_kg ?? item.weightKg) || undefined,
      weight_grams: Number(item.weight_grams ?? item.weightGrams) || undefined,
    })),
    subtotal: order.total,
    tax: 0,
    total: order.total,
    total_amount: order.total,
    razorpay_transaction_id: getPaymentString(order.payment, 'razorpayPaymentId'),
    metadata: {
      razorpay_order_id: getPaymentString(order.payment, 'razorpayOrderId'),
      payment_provider: getPaymentString(order.payment, 'provider'),
    },
  };
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return NextResponse.json({ error: 'Owner access required.' }, { status: 403 });
  }

  const orders = await readOrders();
  const retryableOrders = orders.filter(shouldRetry);
  const results = [];

  for (const order of retryableOrders) {
    try {
      const shipment = await createShipment(buildShipmentDetails(order));
      await updateOrderShipment(order.id, {
        status: 'synced',
        syncedAt: new Date().toISOString(),
        data: shipment,
      });
      results.push({ orderId: order.id, success: true });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Shipmozo sync failed.';
      await updateOrderShipment(order.id, {
        status: 'failed',
        error: errorMessage,
        attemptedAt: new Date().toISOString(),
      });
      results.push({ orderId: order.id, success: false, error: errorMessage });
    }
  }

  return NextResponse.json({
    processed: results.length,
    successful: results.filter((result) => result.success).length,
    failed: results.filter((result) => !result.success).length,
    results,
  });
}
