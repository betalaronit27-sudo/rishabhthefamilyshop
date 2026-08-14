import type { Product } from '@/src/components/store/useStore';
import { getTotalStock, normalizeSizeStock } from '@/src/components/productStock';

type InventoryLineItem = {
  id?: unknown;
  productId?: unknown;
  sku?: unknown;
  name?: unknown;
  quantity?: unknown;
  selectedSize?: unknown;
};

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeQuantity(value: unknown) {
  const quantity = Number(value);
  return Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0;
}

function itemMatchesProduct(item: InventoryLineItem, product: Product) {
  const itemIds = [item.id, item.productId, item.sku].map(clean).filter(Boolean);
  const productIds = [product.id, product.productId, product.sku].map(clean).filter(Boolean);
  const itemName = clean(item.name).toLowerCase();

  return (
    itemIds.some((itemId) => productIds.includes(itemId)) ||
    Boolean(itemName && itemName === clean(product.name).toLowerCase())
  );
}

function quantityChanges(items: unknown[]) {
  return items.reduce<Record<string, { productId?: string; name?: string; selectedSize?: string; quantity: number }>>(
    (changes, item) => {
      if (!item || typeof item !== 'object') {
        return changes;
      }

      const lineItem = item as InventoryLineItem;
      const productId = clean(lineItem.id) || clean(lineItem.productId) || clean(lineItem.sku);
      const name = clean(lineItem.name);
      const selectedSize = clean(lineItem.selectedSize) || undefined;
      const quantity = normalizeQuantity(lineItem.quantity) || 1;
      const key = `${productId || name.toLowerCase()}::${selectedSize || ''}`;

      if (!productId && !name) {
        return changes;
      }

      changes[key] = {
        productId: productId || undefined,
        name: name || undefined,
        selectedSize,
        quantity: (changes[key]?.quantity || 0) + quantity,
      };

      return changes;
    },
    {}
  );
}

export function restoreInventoryForItems(products: Product[], items: unknown[]) {
  const changes = Object.values(quantityChanges(items));

  if (changes.length === 0) {
    return products;
  }

  return products.map((product) => {
    const productChanges = changes.filter((change) => {
      return itemMatchesProduct(
        {
          id: change.productId,
          name: change.name,
          selectedSize: change.selectedSize,
          quantity: change.quantity,
        },
        product
      );
    });

    if (productChanges.length === 0) {
      return product;
    }

    const sizeStock = normalizeSizeStock(product.sizeStock);
    const hasSizeStock = Object.keys(sizeStock).length > 0;
    let fallbackQuantity = 0;

    for (const change of productChanges) {
      if (hasSizeStock && change.selectedSize) {
        sizeStock[change.selectedSize] = (sizeStock[change.selectedSize] || 0) + change.quantity;
      } else {
        fallbackQuantity += change.quantity;
      }
    }

    const nextStock = hasSizeStock
      ? Object.values(sizeStock).reduce((sum, quantity) => sum + quantity, 0)
      : getTotalStock(product) + fallbackQuantity;

    return {
      ...product,
      stock: nextStock,
      sizeStock: hasSizeStock ? sizeStock : product.sizeStock,
    };
  });
}
