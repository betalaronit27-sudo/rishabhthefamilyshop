import { NextResponse } from 'next/server';
import { readOrders } from '../../../lib/order-store';
import { publicCustomerOrder } from '../../../lib/customer-order-public';

function clean(value: string | null) {
  return value?.trim().toLowerCase() || '';
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = clean(searchParams.get('email'));
    const phone = clean(searchParams.get('phone'));

    if (!email && !phone) {
      return NextResponse.json({ error: 'Enter the email or phone used at checkout.' }, { status: 400 });
    }

    const orders = await readOrders();
    const matchingOrders = orders
      .filter((order) => {
        const orderEmail = order.customerEmail.trim().toLowerCase();
        const orderPhone = (order.customerPhone || '').trim().toLowerCase();
        return (email && orderEmail === email) || (phone && orderPhone === phone);
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map(publicCustomerOrder);

    return NextResponse.json({ orders: matchingOrders });
  } catch (error) {
    console.error('Customer orders route error:', error);
    return NextResponse.json({ error: 'Failed to load order history.' }, { status: 500 });
  }
}
