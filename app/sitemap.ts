import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/product-store";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

function productLastModified(product: { dateAdded?: string; updatedAt?: string }) {
  const rawDate = product.updatedAt || product.dateAdded;
  const parsed = rawDate ? new Date(rawDate) : new Date();

  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const products = await getProducts();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/men"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/women"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/kids"), lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/orders"), lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: absoluteUrl("/contact"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
    lastModified: productLastModified(product),
    changeFrequency: "weekly",
    priority: 0.7,
    images: Array.from(new Set([product.imageUrl, ...(product.images || [])].filter(Boolean))),
  }));

  return [...staticRoutes, ...productRoutes];
}

