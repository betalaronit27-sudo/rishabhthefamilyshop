import type { OrderRecord } from './order-store';
import type { Product } from '@/src/components/store/useStore';

type OrderItemView = {
  id?: string;
  productId?: string;
  sku?: string;
  name?: string;
  imageUrl?: string;
  image?: string;
  productImage?: string;
  thumbnail?: string;
  images?: string[];
  category?: string;
  color?: string;
  material?: string;
  fit?: string;
  occasion?: string;
  [key: string]: unknown;
};

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function cleanLower(value: unknown) {
  return clean(value).toLowerCase();
}

export function isOwnerTestOrder(order: OrderRecord) {
  const name = cleanLower(order.customerName);
  const email = cleanLower(order.customerEmail);
  const id = cleanLower(order.id);
  const phone = cleanLower(order.customerPhone);
  const testTokens = ['test user', 'regression user', 'regression'];

  return (
    testTokens.some((token) => name.includes(token) || email.includes(token) || id.includes(token)) ||
    /^test(?:[\s._-]*user)?(?:[\s._-]*\d+)?$/.test(name) ||
    /^test(?:[\s._-].*)?@/.test(email) ||
    email === 'test@example.com' ||
    email.endsWith('@example.com') ||
    phone === '9999999999' ||
    phone === '9876543210'
  );
}

function matchProduct(item: OrderItemView, products: Product[]) {
  const itemIds = [item.id, item.productId, item.sku]
    .map(cleanLower)
    .filter(Boolean);
  const itemName = cleanLower(item.name);

  return products.find((product) => {
    const productIds = [product.id, product.sku, product.productId]
      .map(cleanLower)
      .filter(Boolean);
    const idMatches = itemIds.some((itemId) => productIds.includes(itemId));
    const nameMatches = itemName && cleanLower(product.name) === itemName;

    return idMatches || nameMatches;
  });
}

function firstCleanImage(value: unknown) {
  if (!Array.isArray(value)) {
    return '';
  }

  return value.map(clean).find(Boolean) || '';
}

function enrichOrderItem(item: unknown, products: Product[]) {
  if (!item || typeof item !== 'object') {
    return item;
  }

  const orderItem = item as OrderItemView;
  const product = matchProduct(orderItem, products);
  const imageUrl = clean(orderItem.imageUrl) ||
    clean(orderItem.productImage) ||
    clean(orderItem.image) ||
    clean(orderItem.thumbnail) ||
    firstCleanImage(orderItem.images) ||
    clean(product?.imageUrl) ||
    firstCleanImage(product?.images);
  const images = Array.isArray(orderItem.images) && orderItem.images.length > 0
    ? orderItem.images
    : product?.images;

  return {
    ...orderItem,
    id: orderItem.id || product?.id,
    name: orderItem.name || product?.name,
    imageUrl: imageUrl || undefined,
    images,
    category: orderItem.category || product?.category,
    color: orderItem.color || product?.color,
    material: orderItem.material || product?.material,
    fit: orderItem.fit || product?.fit,
    occasion: orderItem.occasion || product?.occasion,
  };
}

export function ownerVisibleOrders(orders: OrderRecord[], products: Product[]) {
  return orders
    .filter((order) => !isOwnerTestOrder(order))
    .map((order) => ({
      ...order,
      items: Array.isArray(order.items)
        ? order.items.map((item) => enrichOrderItem(item, products))
        : [],
    }));
}
