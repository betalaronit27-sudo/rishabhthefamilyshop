import { normalizeSizeStock, getStockForSize } from '@/src/components/productStock';

export interface CheckoutStockItem {
  selectedSize?: string;
  stock?: number;
  sizeStock?: Record<string, number>;
}

export function resolveInventoryStock(item: CheckoutStockItem, product?: { stock?: number; sizeStock?: Record<string, number> } | null) {
  const selectedSize = typeof item.selectedSize === 'string' && item.selectedSize.trim()
    ? item.selectedSize.trim()
    : undefined;
  const normalizedItemSizeStock = item.sizeStock && typeof item.sizeStock === 'object' && !Array.isArray(item.sizeStock)
    ? normalizeSizeStock(item.sizeStock)
    : null;
  const normalizedItemStock = typeof item.stock === 'number' && Number.isFinite(item.stock)
    ? Math.max(0, Math.floor(item.stock))
    : null;

  if (selectedSize && normalizedItemSizeStock && Object.keys(normalizedItemSizeStock).length > 0) {
    return normalizedItemSizeStock[selectedSize] ?? 0;
  }

  if (normalizedItemStock !== null) {
    return normalizedItemStock;
  }

  if (product) {
    return getStockForSize(product as { stock?: number; sizeStock?: Record<string, number> }, selectedSize);
  }

  return null;
}
