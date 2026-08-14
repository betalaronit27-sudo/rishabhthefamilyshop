import type { Product } from "@/src/components/store/useStore";

export interface ProductPricingDisplay {
  mrp_price: number | null;
  current_price: number;
  discount_percentage: string | null;
}

function money(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
}

export function getProductPricingDisplay(product: Pick<Product, "price"> & Record<string, unknown>): ProductPricingDisplay {
  const currentPrice = money(product.price) || 0;
  const compareAtPrice =
    money(product.mrp_price) ||
    money(product.mrpPrice) ||
    money(product.mrp) ||
    money(product.compareAtPrice) ||
    money(product.originalPrice);

  if (!compareAtPrice || compareAtPrice <= currentPrice) {
    return {
      mrp_price: null,
      current_price: currentPrice,
      discount_percentage: null,
    };
  }

  const discount = Math.round(((compareAtPrice - currentPrice) / compareAtPrice) * 100);

  return {
    mrp_price: compareAtPrice,
    current_price: currentPrice,
    discount_percentage: discount > 0 ? `${discount}% OFF` : null,
  };
}

export function withProductPricing<T extends Product>(product: T): T {
  return {
    ...product,
    ...getProductPricingDisplay(product),
  } as T;
}

export function withProductsPricing<T extends Product>(products: T[]): T[] {
  return products.map(withProductPricing);
}
