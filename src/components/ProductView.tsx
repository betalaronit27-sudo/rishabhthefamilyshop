"use client";

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronRight, Heart, PlayCircle, Ruler, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import ProductCard from './ProductCard';
import { Product, ProductReview, useStore } from './store/useStore';
import { getSizeLabel, getSizeSelectionTitle, isKidsCategory } from './productSizing';
import { getStockForSize, getTotalStock } from './productStock';

type MediaItem = { type: 'image' | 'video'; src: string; label: string };

export default function ProductView({ product }: { product: Product }) {
  const router = useRouter();
  const products = useStore((state) => state.products);
  const addToCart = useStore((state) => state.addToCart);
  const setCartOpen = useStore((state) => state.setCartOpen);
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeError, setSizeError] = useState('');

  const galleryImages = useMemo(
    () => Array.from(new Set([product.imageUrl, ...(product.images || [])].filter(Boolean))),
    [product],
  );

  const mediaItems = useMemo<MediaItem[]>(() => {
    const imageItems = galleryImages.map((image, index) => ({
      type: 'image' as const,
      src: image,
      label: index === 0 ? 'Main image' : `Product image ${index + 1}`,
    }));

    return product.videoUrl
      ? [...imageItems, { type: 'video' as const, src: product.videoUrl, label: 'Product video' }]
      : imageItems;
  }, [galleryImages, product.videoUrl]);

  const [activeMedia, setActiveMedia] = useState<MediaItem>(mediaItems[0] || {
    type: 'image',
    src: product.imageUrl,
    label: 'Main image',
  });

  const availableSizes = product.sizes?.filter(Boolean) || [];
  const sizeLabel = getSizeLabel(product);
  const sizeSelectionTitle = getSizeSelectionTitle(product);
  const isKidsProduct = isKidsCategory(product.category);
  const stock = selectedSize ? getStockForSize(product, selectedSize) : getTotalStock(product);
  const outOfStock = stock <= 0;
  const hasSelectedSize = availableSizes.length === 0 || Boolean(selectedSize);
  const reviews = useMemo(
    () => (Array.isArray(product.reviews) ? product.reviews : [])
      .filter((review): review is ProductReview => Boolean(review?.experience) && Number(review?.rating) > 0),
    [product.reviews],
  );
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0;
  const currentPrice = product.current_price || product.price;
  const mrpPrice = product.mrp_price && product.mrp_price > currentPrice ? product.mrp_price : null;

  const similarProducts = products
    .filter((item) => item.id !== product.id && (
      item.category === product.category ||
      item.material === product.material ||
      item.occasion === product.occasion
    ))
    .slice(0, 4);

  const requireSize = () => {
    if (!hasSelectedSize) {
      setSizeError(`Please select ${isKidsProduct ? 'an age' : 'a size'} before continuing.`);
      return false;
    }

    setSizeError('');
    return true;
  };

  const cartProduct = () => ({
    ...product,
    selectedSize: selectedSize || undefined,
    sizes: selectedSize ? [selectedSize] : product.sizes,
    stock: selectedSize ? getStockForSize(product, selectedSize) : getTotalStock(product),
  });

  const addSelectedToCart = () => {
    if (!requireSize()) return;
    addToCart(cartProduct());
  };

  const buyNow = () => {
    if (!requireSize()) return;
    addToCart(cartProduct());
    setCartOpen(false);
    router.push('/checkout');
  };

  return (
    <main className="bg-[#f5f6f8] text-[#111827]">
      <section className="border-b border-gray-200 bg-white">
        <div className="container mx-auto flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-gray-500 sm:px-6 lg:px-8">
          <span>Home</span>
          <ChevronRight size={14} />
          <span>{product.category.charAt(0).toUpperCase() + product.category.slice(1)}</span>
          <ChevronRight size={14} />
          <span className="font-semibold text-gray-800">{product.name}</span>
        </div>
      </section>

      <section className="container mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="grid gap-4 rounded-lg bg-white p-4 shadow-sm lg:grid-cols-[88px_minmax(0,1fr)]">
            <div className="order-2 grid grid-cols-5 gap-2 sm:grid-cols-6 lg:order-1 lg:grid-cols-1">
              {mediaItems.map((item, index) => (
                <button
                  type="button"
                  key={`${item.src}-${index}`}
                  onClick={() => setActiveMedia(item)}
                  className={`relative aspect-square overflow-hidden rounded-md border bg-white ${activeMedia.src === item.src ? 'border-[#c53030] ring-2 ring-red-100' : 'border-gray-200 hover:border-gray-400'}`}
                  aria-label={item.label}
                >
                  {item.type === 'image' ? (
                    <Image src={item.src} alt={item.label} fill className="object-cover" sizes="88px" unoptimized />
                  ) : (
                    <>
                      <video src={item.src} muted playsInline className="h-full w-full object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                        <PlayCircle size={22} />
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>

            <div className="order-1 lg:order-2">
              <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-gray-100">
                {activeMedia.type === 'image' ? (
                  <Image
                    src={activeMedia.src}
                    alt={product.name}
                    fill
                    className="object-contain"
                    priority
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    unoptimized
                  />
                ) : (
                  <video src={activeMedia.src} controls className="h-full w-full bg-black object-contain" />
                )}
              </div>
            </div>
          </div>

          <aside className="h-fit rounded-lg bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#c53030]">{product.category} collection</p>
            <h1 className="mt-3 text-2xl font-bold leading-tight text-gray-950 sm:text-3xl">{product.name}</h1>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-b border-gray-200 pb-4">
              <span className="inline-flex items-center gap-1 rounded bg-green-700 px-2 py-1 text-sm font-semibold text-white">
                {averageRating ? averageRating.toFixed(1) : 'New'} <Star size={14} fill="currentColor" />
              </span>
              <span className="text-sm text-gray-600">{reviews.length ? `${reviews.length} customer review${reviews.length === 1 ? '' : 's'}` : 'Quality checked product'}</span>
              <button type="button" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-[#c53030]">
                <Heart size={17} /> Save
              </button>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-end gap-3">
                {mrpPrice ? (
                  <span className="pb-1 text-lg font-semibold text-gray-400 line-through">Rs. {mrpPrice.toFixed(2)}</span>
                ) : null}
                <span className="text-3xl font-bold text-gray-950">Rs. {currentPrice.toFixed(2)}</span>
                {product.discount_percentage ? (
                  <span className="mb-1 rounded bg-green-50 px-2 py-1 text-sm font-bold text-green-700">{product.discount_percentage}</span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-green-700">Inclusive of all taxes</p>
            </div>

            <div className="mt-6">
              {availableSizes.length > 0 ? (
                <>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-[0.12em]">{sizeSelectionTitle}</h2>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500"><Ruler size={14} /> {isKidsProduct ? 'Age guide' : 'Size guide'}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {availableSizes.map((size) => (
                    <button
                      type="button"
                      key={size}
                      onClick={() => {
                        setSelectedSize(size);
                        setSizeError('');
                      }}
                      className={`rounded-md border px-3 py-3 text-sm font-bold transition ${selectedSize === size ? 'border-[#c53030] bg-[#c53030] text-white' : 'border-gray-300 bg-white text-gray-900 hover:border-[#c53030]'}`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
                </>
              ) : (
                <p className="rounded-md bg-gray-50 p-3 text-sm font-semibold text-gray-700">No {sizeLabel.toLowerCase()} selection required for this product.</p>
              )}
              {sizeError && <p className="mt-2 text-sm font-semibold text-red-600">{sizeError}</p>}
            </div>

            <p className={`mt-5 font-bold ${outOfStock ? 'text-red-600' : 'text-green-700'}`}>
              {outOfStock ? 'Out of stock' : `In stock - ${stock} available`}
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={addSelectedToCart}
                disabled={outOfStock}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#c53030] bg-white px-4 py-3 text-sm font-bold uppercase text-[#c53030] hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400"
              >
                <ShoppingBag size={18} /> {outOfStock ? 'Out of Stock' : 'Add to Cart'}
              </button>
              <button
                type="button"
                onClick={buyNow}
                disabled={outOfStock}
                className="inline-flex items-center justify-center rounded-md bg-[#c53030] px-4 py-3 text-sm font-bold uppercase text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {outOfStock ? 'Out of Stock' : 'Buy Now'}
              </button>
            </div>

            <div className="mt-6 grid gap-3 border-t border-gray-200 pt-5 text-sm text-gray-700">
              <p className="flex items-center gap-2"><Truck size={18} className="text-[#c53030]" /> Fast local delivery and pickup support</p>
              <p className="flex items-center gap-2"><ShieldCheck size={18} className="text-[#c53030]" /> Secure checkout with required contact and address details</p>
              <p className="flex items-center gap-2"><CheckCircle2 size={18} className="text-[#c53030]" /> Care: {product.care || 'Follow wash label instructions'}</p>
            </div>
          </aside>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="rounded-lg bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold uppercase">Product Details</h2>
            <p className="mt-4 leading-relaxed text-gray-700">{product.description || 'A detailed description for this product is not available yet.'}</p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                ['Material', product.material || 'Premium blend'],
                ['Color', product.color || 'As shown'],
                ['Fit', product.fit || 'Regular'],
                ['Occasion', product.occasion || 'Everyday'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border border-gray-200 bg-gray-50 p-4">
                  <span className="block text-xs font-bold uppercase tracking-[0.14em] text-gray-500">{label}</span>
                  <strong className="mt-1 block text-gray-950">{value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold uppercase">Why Buy Here</h2>
            <div className="mt-5 space-y-4 text-sm text-gray-700">
              <p><strong className="text-gray-950">Verified media:</strong> Photos and videos uploaded by the store owner show the actual product, material, and finish.</p>
              <p><strong className="text-gray-950">Easy support:</strong> Use order history for cancellations before delivery and returns after delivery.</p>
              <p><strong className="text-gray-950">{sizeLabel} first:</strong> Checkout starts only after selecting an available {sizeLabel.toLowerCase()}.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-10 sm:px-6 lg:px-8">
        <div className="rounded-lg bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-gray-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold uppercase">Customer Reviews</h2>
              <p className="mt-1 text-sm text-gray-600">Reviews from customers who bought this product.</p>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-md bg-gray-100 px-3 py-2 text-sm font-bold text-gray-900">
              <Star size={17} className="text-amber-500" fill="currentColor" />
              {averageRating ? `${averageRating.toFixed(1)} / 5` : 'No ratings yet'}
            </div>
          </div>

          {reviews.length > 0 ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {reviews.map((review) => (
                <article key={review.id} className="rounded-md border border-gray-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-gray-950">{review.customerName || 'Verified customer'}</p>
                      <p className="text-xs text-gray-500">{new Date(review.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
                    </div>
                    <div className="flex text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <Star key={rating} size={17} fill={rating <= review.rating ? 'currentColor' : 'none'} />
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-gray-700">{review.experience}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-md bg-gray-50 p-4 text-sm text-gray-600">No customer reviews yet.</p>
          )}
        </div>
      </section>

      {similarProducts.length > 0 && (
        <section className="bg-white py-12">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="mb-6 text-2xl font-bold uppercase">Similar Products</h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {similarProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
