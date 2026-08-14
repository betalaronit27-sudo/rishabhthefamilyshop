import 'server-only';
import { saveOrder } from './order-store';
import { getProducts, replaceProducts } from './product-store';
import { createShipment } from '@/src/components/shipmozo';
import { getStockForSize, getTotalStock, normalizeSizeStock } from '@/src/components/productStock';
import { resolveInventoryStock } from './checkout-stock';
import { cleanCheckoutString, validateCheckoutContactAndAddress } from './checkout-validation';
import { verifyCheckoutToken } from './checkout-verification';

export interface CheckoutCartItem {
  id?: string;
  name?: string;
  quantity?: number;
  price?: number;
  selectedSize?: string;
  imageUrl?: string;
  images?: string[];
  stock?: number;
  sizeStock?: Record<string, number>;
  category?: string;
  kidsGender?: 'boys' | 'girls';
  material?: string;
  color?: string;
  fit?: string;
  occasion?: string;
  weight_kg?: number;
  weightKg?: number;
  weight_grams?: number;
  weightGrams?: number;
}

export interface CheckoutOrderInput {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  address?: string;
  shippingAddress?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  paymentMethod?: 'prepaid' | 'cod';
  payment?: unknown;
  checkoutVerificationToken?: string;
  items?: CheckoutCartItem[];
  total?: number;
}

export class CheckoutOrderError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function cleanString(value: unknown) {
  return cleanCheckoutString(value);
}

function normalizeQuantity(value: unknown) {
  const quantity = Number(value);
  return Number.isInteger(quantity) && quantity > 0 ? quantity : null;
}

function normalizePrice(value: unknown) {
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function normalizePositiveNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

function getPaymentString(payment: unknown, key: string) {
  if (!payment || typeof payment !== 'object') {
    return undefined;
  }

  const value = (payment as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function requestedQuantities(items: CheckoutCartItem[]) {
  return items.reduce<Record<string, { productId: string; selectedSize?: string; quantity: number }>>((totals, item) => {
    const id = cleanString(item.id);
    const quantity = normalizeQuantity(item.quantity);

    if (!id) {
      return totals;
    }

    const selectedSize = cleanString(item.selectedSize) || undefined;
    const key = `${id}::${selectedSize || ''}`;
    totals[key] = {
      productId: id,
      selectedSize,
      quantity: (totals[key]?.quantity || 0) + (quantity || 0),
    };
    return totals;
  }, {});
}

export async function placeCheckoutOrder(body: CheckoutOrderInput) {
  const { customerName, customerEmail, customerPhone, shippingAddress, paymentMethod, payment, checkoutVerificationToken, items, total } = body;

  const normalizedPaymentMethod: 'prepaid' | 'cod' | null = paymentMethod === 'prepaid' ? 'prepaid' : paymentMethod === 'cod' ? 'cod' : null;
  const contactValidation = validateCheckoutContactAndAddress({
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
  });

  if (
    !shippingAddress ||
    !Array.isArray(items) ||
    items.length === 0 ||
    typeof total !== 'number'
  ) {
    throw new CheckoutOrderError('Missing order details.', 400);
  }

  if (!normalizedPaymentMethod) {
    throw new CheckoutOrderError('Please choose a valid payment method.', 400);
  }

  if (!contactValidation.valid) {
    throw new CheckoutOrderError(contactValidation.message, 400);
  }

  const cleanShippingAddress = contactValidation.normalized.shippingAddress;
  const cleanAddress = contactValidation.normalized.address;
  const cleanCustomerName = contactValidation.normalized.customerName;
  const cleanCustomerEmail = contactValidation.normalized.customerEmail;
  const cleanCustomerPhone = contactValidation.normalized.customerPhone;

  if (!verifyCheckoutToken(checkoutVerificationToken, cleanCustomerEmail, cleanCustomerPhone)) {
    throw new CheckoutOrderError('Please verify your checkout email before placing the order.', 403);
  }

  const normalizedItems = items.map((item) => {
    const quantity = normalizeQuantity(item.quantity);
    const price = normalizePrice(item.price);
    const id = cleanString(item.id);

    if (!id || !item.name || quantity === null || price === null) {
      throw new CheckoutOrderError('Invalid cart item details.', 400);
    }

    return {
      ...item,
      id,
      name: cleanString(item.name) || 'Product',
      quantity,
      price,
      selectedSize: cleanString(item.selectedSize) || undefined,
    };
  });

  const computedTotal = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (Math.abs(computedTotal - total) > 0.01) {
    throw new CheckoutOrderError('Cart total changed. Please refresh and try again.', 409);
  }

  const products = await getProducts();
  const enrichedItems = normalizedItems.map((item) => {
    const product = products.find((product) => product.id === item.id);

    return {
      ...item,
      name: product?.name || item.name,
      imageUrl: item.imageUrl || product?.imageUrl,
      images: Array.isArray(item.images) && item.images.length > 0 ? item.images : product?.images,
      category: item.category || product?.category,
      kidsGender: item.kidsGender || product?.kidsGender,
      material: item.material || product?.material,
      color: item.color || product?.color,
      fit: item.fit || product?.fit,
      occasion: item.occasion || product?.occasion,
    };
  });
  const quantities = requestedQuantities(normalizedItems);

  for (const request of Object.values(quantities)) {
    const normalizedItem = normalizedItems.find((item) => item.id === request.productId);
    const product = products.find((item) => item.id === request.productId);
    const stock = normalizedItem ? resolveInventoryStock(normalizedItem, product) : null;
    const sizeSuffix = request.selectedSize ? ` in size ${request.selectedSize}` : '';

    if (stock === null) {
      continue;
    }

    if (stock <= 0) {
      throw new CheckoutOrderError(`${product?.name || normalizedItem?.name || 'This product'}${sizeSuffix} is out of stock.`, 409);
    }

    if (request.quantity > stock) {
      throw new CheckoutOrderError(`Only ${stock} item(s) available for ${product?.name || normalizedItem?.name || 'this product'}${sizeSuffix}.`, 409);
    }
  }

  const updatedProducts = products.map((product) => {
    const productRequests = Object.values(quantities).filter((request) => request.productId === product.id);
    if (productRequests.length === 0) {
      return product;
    }

    const nextSizeStock = normalizeSizeStock(product.sizeStock);

    for (const request of productRequests) {
      if (request.selectedSize && Object.prototype.hasOwnProperty.call(nextSizeStock, request.selectedSize)) {
        nextSizeStock[request.selectedSize] = Math.max(0, nextSizeStock[request.selectedSize] - request.quantity);
      }
    }

    const hasSizeStock = Object.keys(nextSizeStock).length > 0;
    const fallbackOrderedQuantity = productRequests
      .filter((request) => !request.selectedSize || !Object.prototype.hasOwnProperty.call(nextSizeStock, request.selectedSize))
      .reduce((sum, request) => sum + request.quantity, 0);
    const nextStock = hasSizeStock
      ? Object.values(nextSizeStock).reduce((sum, quantity) => sum + quantity, 0)
      : Math.max(0, getTotalStock(product) - fallbackOrderedQuantity);

    return {
      ...product,
      stock: nextStock,
      sizeStock: hasSizeStock ? nextSizeStock : product.sizeStock,
    };
  });

  const orderId = `order_${Date.now()}`;
  const shipmentDetails = {
    order_id: orderId,
    customer_name: cleanCustomerName,
    customer_email: cleanCustomerEmail,
    customer_phone: cleanCustomerPhone,
    customer_address: cleanShippingAddress,
    payment_method: normalizedPaymentMethod,
    items: enrichedItems.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      price: item.price,
      sku: item.id,
      size: item.selectedSize,
      weight_kg: normalizePositiveNumber(item.weight_kg ?? item.weightKg),
      weight_grams: normalizePositiveNumber(item.weight_grams ?? item.weightGrams),
    })),
    subtotal: computedTotal,
    tax: 0,
    total: computedTotal,
    total_amount: computedTotal,
    razorpay_transaction_id: getPaymentString(payment, 'razorpayPaymentId'),
    metadata: {
      razorpay_order_id: getPaymentString(payment, 'razorpayOrderId'),
      payment_provider: getPaymentString(payment, 'provider'),
    },
  };

  let shipmentResult: unknown = null;
  let shipmentError: string | null = null;
  const shouldSyncShipmozo = process.env.SHIPMOZO_SYNC_DURING_CHECKOUT?.trim() !== 'false';

  if (shouldSyncShipmozo) {
    try {
      shipmentResult = await createShipment(shipmentDetails);
    } catch (error) {
      shipmentError = error instanceof Error ? error.message : 'Shipmozo sync failed.';
      console.error('Shipmozo sync failed:', shipmentError);
    }
  }

  let savedProducts = products;
  try {
    savedProducts = await replaceProducts(updatedProducts);
  } catch (error) {
    console.error('Failed to update product inventory; order was not saved.', error);
    throw new CheckoutOrderError('Could not update product stock. Please try again.', 500);
  }

  const newOrder = await saveOrder({
    id: orderId,
    customerName: cleanCustomerName,
    customerEmail: cleanCustomerEmail,
    customerPhone: cleanCustomerPhone,
    address: cleanAddress,
    shippingAddress: shipmentDetails.customer_address,
    paymentMethod: shipmentDetails.payment_method,
    payment,
    shipment: shipmentResult || (shouldSyncShipmozo
      ? {
          status: 'failed',
          error: shipmentError,
          attemptedAt: new Date().toISOString(),
        }
      : {
          status: 'pending',
          message: 'Shipmozo sync is disabled by server configuration.',
          attemptedAt: null,
        }),
    items: enrichedItems,
    total: computedTotal,
  });

  return {
    success: true,
    orderId: newOrder.id,
    order: newOrder,
    products: savedProducts,
    shipment: newOrder.shipment,
    shipmentSynced: shouldSyncShipmozo && !shipmentError,
    shipmentError,
    message: shipmentError
      ? 'Order placed, but Shipmozo sync failed. Please check the Shipmozo API settings.'
      : shouldSyncShipmozo
        ? 'Order placed and shipment created!'
        : 'Order placed. Shipmozo sync is disabled by server configuration.',
  };
}
