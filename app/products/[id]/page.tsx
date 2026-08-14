import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductPageClient from "./ProductPageClient";
import { getProducts } from "@/lib/product-store";
import { absoluteUrl, breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { getTotalStock } from "@/src/components/productStock";

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

async function getProduct(id: string) {
  const products = await getProducts();
  return products.find((product) => product.id === id) || null;
}

export async function generateStaticParams() {
  const products = await getProducts();

  return products.map((product) => ({
    id: product.id,
  }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) {
    return buildMetadata({
      title: "Product Not Found",
      description: "This product is no longer available at Rishabh The Family Shop.",
      path: `/products/${id}`,
      noIndex: true,
    });
  }

  const description = product.description ||
    `Shop ${product.name} from the ${product.category} collection at Rishabh The Family Shop.`;

  return buildMetadata({
    title: product.name,
    description,
    path: `/products/${product.id}`,
    image: product.imageUrl,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProduct(id);

  if (!product) {
    notFound();
  }

  const currentPrice = product.current_price || product.price;
  const stock = getTotalStock(product);
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || `${product.name} from Rishabh The Family Shop.`,
    image: Array.from(new Set([product.imageUrl, ...(product.images || [])].filter(Boolean))),
    sku: product.id,
    brand: {
      "@type": "Brand",
      name: "Rishabh The Family Shop",
    },
    category: product.category,
    color: product.color || undefined,
    material: product.material || undefined,
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/products/${product.id}`),
      priceCurrency: "INR",
      price: currentPrice,
      availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
    aggregateRating: product.reviews?.length
      ? {
          "@type": "AggregateRating",
          ratingValue: (
            product.reviews.reduce((total, review) => total + Number(review.rating || 0), 0) /
            product.reviews.length
          ).toFixed(1),
          reviewCount: product.reviews.length,
        }
      : undefined,
  };

  return (
    <>
      <JsonLd data={productJsonLd} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: product.category.charAt(0).toUpperCase() + product.category.slice(1), path: `/${product.category}` },
          { name: product.name, path: `/products/${product.id}` },
        ])}
      />
      <ProductPageClient product={product} />
    </>
  );
}
