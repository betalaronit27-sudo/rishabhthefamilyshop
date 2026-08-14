import type { Product } from './store/useStore';

export type SizeStock = Record<string, number>;

export function normalizeSizeStock(value: unknown): SizeStock {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.entries(value as Record<string, unknown>).reduce<SizeStock>((stock, [size, quantity]) => {
    const cleanSize = size.trim();
    const cleanQuantity = Math.max(0, Math.floor(Number(quantity || 0)));

    if (cleanSize) {
      stock[cleanSize] = cleanQuantity;
    }

    return stock;
  }, {});
}

export function getTotalStock(product: Pick<Product, 'stock' | 'sizeStock'>) {
  const sizeStock = normalizeSizeStock(product.sizeStock);
  const totalSizeStock = Object.values(sizeStock).reduce((sum, quantity) => sum + quantity, 0);

  return Object.keys(sizeStock).length > 0
    ? totalSizeStock
    : Math.max(0, Math.floor(Number(product.stock ?? 0)));
}

export function getStockForSize(product: Pick<Product, 'stock' | 'sizeStock'>, selectedSize?: string) {
  const sizeStock = normalizeSizeStock(product.sizeStock);

  if (selectedSize && Object.keys(sizeStock).length > 0) {
    return sizeStock[selectedSize] ?? 0;
  }

  return getTotalStock(product);
}
