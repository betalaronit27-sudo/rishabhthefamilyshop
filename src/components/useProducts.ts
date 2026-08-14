"use client";

import { useCallback, useEffect, useState } from "react";
import { Product, useStore } from "./store/useStore";

async function fetchProducts() {
  const response = await fetch("/api/products", { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Failed to load products.");
  }

  const data = await response.json();
  return Array.isArray(data.products) ? (data.products as Product[]) : [];
}

export function useProducts() {
  const products = useStore((state) => state.products);
  const setProducts = useStore((state) => state.setProducts);
  const [loading, setLoading] = useState(products.length === 0);
  const [error, setError] = useState<string | null>(null);

  const refreshProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const nextProducts = await fetchProducts();
      setProducts(nextProducts);
      return nextProducts;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load products.";
      setError(message);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [setProducts]);

  useEffect(() => {
    refreshProducts().catch(() => undefined);
  }, [refreshProducts]);

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const productsDetail = event instanceof CustomEvent ? event.detail?.products : undefined;

      if (Array.isArray(productsDetail)) {
        setProducts(productsDetail);
        return;
      }

      refreshProducts().catch(() => undefined);
    };

    window.addEventListener("focus", handleUpdate);
    window.addEventListener("shopProductsUpdated", handleUpdate);

    return () => {
      window.removeEventListener("focus", handleUpdate);
      window.removeEventListener("shopProductsUpdated", handleUpdate);
    };
  }, [refreshProducts]);

  return { products, setProducts, refreshProducts, loading, error };
}
