import type { OrderActionState, OrderRecord } from './order-store';

function publicActionState(action?: OrderActionState) {
  if (!action) {
    return undefined;
  }

  return {
    status: action.status,
    reason: action.reason,
    requestedAt: action.requestedAt,
    completedAt: action.completedAt,
  };
}

export function publicCustomerOrder(order: OrderRecord) {
  return {
    id: order.id,
    date: order.date,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    address: order.address,
    paymentMethod: order.paymentMethod,
    lifecycleStatus: order.lifecycleStatus || 'placed',
    cancellation: publicActionState(order.cancellation),
    returnRequest: publicActionState(order.returnRequest),
    refund: publicActionState(order.refund),
    items: order.items,
    total: order.total,
    status: order.status,
    finishedAt: order.finishedAt,
  };
}
