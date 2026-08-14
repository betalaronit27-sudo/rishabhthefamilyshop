"use client";

import ProductView from "@/src/components/ProductView";
import type { Product } from "@/src/components/store/useStore";

export default function ProductPageClient({ product }: { product: Product }) {
  return <ProductView product={product} />;
}

