import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { get, put } from "@vercel/blob";
import type { Product, ProductReview } from "@/src/components/store/useStore";
import { withProductsPricing } from "./product-pricing";

const PRODUCTS_BLOB_PATH = "inventory/products.json";
const BLOB_TIMEOUT_MS = 30000;

function getLocalDataDirectory() {
  if (isProduction()) {
    return path.join(process.env.TMPDIR || os.tmpdir(), 'rishabh-shop', 'data');
  }

  return path.join(process.cwd(), 'data');
}

const localProductsPath = path.join(getLocalDataDirectory(), "products.json");
const BLOB_MEDIA_TIMEOUT_MS = 120000;

function hasBlobConfig() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function isProduction() {
  return process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
}

function isTimeout(error: unknown) {
  return error instanceof Error && error.message === "Vercel Blob request timed out.";
}

async function withBlobTimeout<T>(operation: Promise<T>, timeoutMs = BLOB_TIMEOUT_MS) {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("Vercel Blob request timed out.")), timeoutMs);
  });

  try {
    return await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

function normalizeProduct(value: unknown): Product | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const product = value as Product;
  return product.id && product.name && typeof product.price === "number" && product.category && product.imageUrl
    ? product
    : null;
}

function normalizeProducts(value: unknown): Product[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    const product = normalizeProduct(item);
    return product ? [product] : [];
  });
}

function hasInlineMedia(product: Product) {
  return (
    product.imageUrl.startsWith("data:") ||
    product.images?.some((image) => image.startsWith("data:")) ||
    product.videoUrl?.startsWith("data:")
  );
}

function removeInlineMediaProducts(products: Product[]) {
  if (!hasBlobConfig() && !isProduction()) {
    return products;
  }

  return products.filter((product) => !hasInlineMedia(product));
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  const response = new Response(stream);
  return response.text();
}

function dataUrlToUpload(dataUrl: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);

  if (!match) {
    return null;
  }

  const contentType = match[1];
  const base64 = match[2];
  const extension = contentType.split("/")[1]?.replace("jpeg", "jpg") || "bin";

  return {
    body: Buffer.from(base64, "base64"),
    contentType,
    extension,
  };
}

async function uploadProductMedia(productId: string, mediaUrl: string) {
  if (!mediaUrl.startsWith("data:")) {
    return mediaUrl;
  }

  if (!hasBlobConfig()) {
    if (isProduction()) {
      throw new Error("Vercel Blob is not configured. Enable Blob Storage for this project.");
    }

    return mediaUrl;
  }

  const upload = dataUrlToUpload(mediaUrl);

  if (!upload) {
    return mediaUrl;
  }

  try {
    const blob = await withBlobTimeout(
      put(`products/${productId}-${Date.now()}.${upload.extension}`, upload.body, {
        access: "public",
        addRandomSuffix: true,
        contentType: upload.contentType,
      }),
      BLOB_MEDIA_TIMEOUT_MS
    );

    return blob.url;
  } catch (error) {
    if (isProduction() || hasBlobConfig()) {
      throw error;
    }

    console.warn("Vercel Blob product media upload failed; keeping local media data.", error);
    return mediaUrl;
  }
}

async function normalizeAndUploadProducts(products: Product[]) {
  const normalizedProducts = normalizeProducts(products);

  return Promise.all(normalizedProducts.map((product) => uploadProductAssets(product)));
}

async function uploadProductAssets(product: Product) {
  const imageUrl = await uploadProductMedia(product.id, product.imageUrl);
  const images = product.images
    ? await Promise.all(product.images.map((image, index) => uploadProductMedia(`${product.id}-${index}`, image)))
    : undefined;
  const videoUrl = product.videoUrl
    ? await uploadProductMedia(`${product.id}-video`, product.videoUrl)
    : undefined;

  return {
    ...product,
    imageUrl,
    images,
    videoUrl,
  };
}

async function readLocalProducts() {
  try {
    const file = await fs.readFile(localProductsPath, "utf-8");
    return normalizeProducts(JSON.parse(file));
  } catch (error) {
    // If file doesn't exist or cannot be read (e.g., read-only filesystem),
    // return empty list so callers can rely on blob storage.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    console.warn('Could not read local products file; returning empty products list.', error);
    return [];
  }
}

async function writeLocalProducts(products: Product[]) {
  try {
    await fs.mkdir(path.dirname(localProductsPath), { recursive: true });
    await fs.writeFile(localProductsPath, JSON.stringify(products, null, 2));
  } catch (error) {
    // Swallow EROFS (read-only filesystem) in production serverless environments.
    if ((error as NodeJS.ErrnoException).code === 'EROFS') {
      console.warn('Local products file is not writable (read-only filesystem). Skipping local write.', error);
      return;
    }

    throw error;
  }
}

async function writeProducts(products: Product[]) {
  let blobWriteError: unknown = null;

  if (hasBlobConfig()) {
    try {
      await withBlobTimeout(
        put(PRODUCTS_BLOB_PATH, JSON.stringify(products, null, 2), {
          access: "public",
          allowOverwrite: true,
          contentType: "application/json",
          cacheControlMaxAge: 60,
        })
      );
    } catch (error) {
      blobWriteError = error;
      console.warn("Vercel Blob products write failed; falling back to local storage.", error);
    }
  }

  await writeLocalProducts(products);

  if (blobWriteError && isProduction()) {
    throw new Error("Could not save products to Vercel Blob. Please try again.");
  }

  return products;
}

export async function getProducts() {
  if (hasBlobConfig()) {
    try {
      const result = await withBlobTimeout(get(PRODUCTS_BLOB_PATH, { access: "public" }));

      if (!result || result.statusCode !== 200 || !result.stream) {
        return withProductsPricing(removeInlineMediaProducts(await readLocalProducts()));
      }

      const text = await streamToText(result.stream);
      return withProductsPricing(removeInlineMediaProducts(normalizeProducts(JSON.parse(text))));
    } catch (error) {
      console.warn("Vercel Blob products read failed; using local products fallback.", error);
      return withProductsPricing(removeInlineMediaProducts(await readLocalProducts()));
    }
  }

  return withProductsPricing(removeInlineMediaProducts(await readLocalProducts()));
}

export async function replaceProducts(products: Product[]) {
  const normalizedProducts = await normalizeAndUploadProducts(products);

  return writeProducts(normalizedProducts);
}

export async function upsertProduct(product: Product) {
  const normalizedProduct = normalizeProduct(product);

  if (!normalizedProduct) {
    throw new Error("Invalid product data.");
  }

  const products = await getProducts();
  const savedProduct = await uploadProductAssets(normalizedProduct);
  await writeProducts([...products.filter((item) => item.id !== savedProduct.id), savedProduct]);

  return savedProduct;
}

export async function removeProduct(id: string) {
  const products = await getProducts();
  return writeProducts(products.filter((product) => product.id !== id));
}

export async function addProductReview(productId: string, review: ProductReview) {
  const products = await getProducts();
  const productIndex = products.findIndex((product) => product.id === productId);

  if (productIndex === -1) {
    throw new Error("Product not found.");
  }

  const product = products[productIndex];
  const existingReviews = Array.isArray(product.reviews) ? product.reviews : [];
  const nextReviews = [
    ...existingReviews.filter((item) => !(item.orderId === review.orderId && item.productId === review.productId)),
    review,
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const updatedProduct = {
    ...product,
    reviews: nextReviews,
  };

  products[productIndex] = updatedProduct;
  await writeProducts(products);

  return updatedProduct;
}
