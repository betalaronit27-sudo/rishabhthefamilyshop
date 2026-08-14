import { NextResponse } from 'next/server';
import { createShipment } from '@/src/components/shipmozo';

export async function POST(request: Request) {
  try {
    const orderData = await request.json();

    // 1. You would typically save the order to your database here.
    // For now, we'll just generate an ID.
    const orderId = `order_${Date.now()}`;

    // 2. Prepare shipment details for Shipmozo
    const shipmentDetails = {
      order_id: orderId,
      customer_name: orderData.customerName,
      customer_email: orderData.customerEmail,
      customer_phone: orderData.customerPhone,
      customer_address: orderData.shippingAddress,
      payment_method: orderData.paymentMethod === 'cod' ? 'cod' as const : 'prepaid' as const,
      items: orderData.items.map((item: any) => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        sku: item.id,
        size: item.selectedSize,
      })),
      total: orderData.total,
    };

    // 3. Create the shipment via Shipmozo API
    // In a real app, you might do this asynchronously or from an admin panel.
    const shipmentResult = await createShipment(shipmentDetails);

    console.log('Shipmozo shipment created:', shipmentResult);

    // 4. Return a success response with the orderId
    // You could also include the tracking number from shipmentResult if available.
    return NextResponse.json({ message: 'Order placed and shipment created!', orderId });

  } catch (error) {
    console.error('Failed to process order:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    return new NextResponse(JSON.stringify({ message: `Error processing order: ${errorMessage}` }), { status: 500 });
  }
}
