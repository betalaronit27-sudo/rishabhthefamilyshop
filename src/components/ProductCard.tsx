"use client";
// FIXED PATH BELOW
import { Product, useStore } from './store/useStore';
import { ShoppingBag } from 'lucide-react';
import Image from 'next/image'
import Link from 'next/link'
import { getSizeLabel } from './productSizing';
import { getTotalStock } from './productStock';

export default function ProductCard({ product }: { product: Product }) {
  const addToCart = useStore((state) => state.addToCart);
  const stock = getTotalStock(product);
  const outOfStock = stock <= 0;
  const needsSize = Boolean(product.sizes?.length);
  const currentPrice = product.current_price || product.price;
  const mrpPrice = product.mrp_price && product.mrp_price > currentPrice ? product.mrp_price : null;
  const collectionLabel = product.category === 'kids' && product.kidsGender
    ? `Kids ${product.kidsGender.charAt(0).toUpperCase() + product.kidsGender.slice(1)} Collection`
    : `${product.category.charAt(0).toUpperCase() + product.category.slice(1)} Collection`;

  return (
    <div className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500 border border-gray-100 flex flex-col h-full">
      <Link
        href={`/products/${product.id}`}
        className="relative h-[350px] w-full overflow-hidden"
      >
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-700 group-hover:scale-110"
          unoptimized
        />
        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4 gap-2">
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (outOfStock || needsSize) {
                window.location.href = `/products/${product.id}`;
                return;
              }
              addToCart(product);
            }}
            disabled={outOfStock}
            className="w-full bg-[#c53030] text-white py-3 rounded-lg flex items-center justify-center gap-2 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 font-heading font-bold tracking-widest text-xs hover:bg-red-700 active:scale-95 disabled:bg-gray-500 disabled:cursor-not-allowed"
          >
            <ShoppingBag size={18} />
            {outOfStock ? 'OUT OF STOCK' : needsSize ? 'SELECT SIZE' : 'ADD TO CART'}
          </button>
        </div>
      </Link>
      <div className="p-6 flex flex-col items-center text-center">
        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-[0.3em] mb-2">
          {collectionLabel}
        </span>
        <h3 className="font-heading font-bold text-brand-primary uppercase tracking-wider text-sm mb-2 line-clamp-1">
          {product.name}
        </h3>
        <div className="w-8 h-[2px] bg-[#c53030] mb-3"></div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {mrpPrice ? (
            <span className="text-sm font-semibold text-gray-400 line-through">Rs. {mrpPrice}</span>
          ) : null}
          <span className="font-orbitron text-brand-accent font-bold text-lg">Rs. {currentPrice}</span>
          {product.discount_percentage ? (
            <span className="rounded bg-green-50 px-2 py-1 text-[10px] font-bold text-green-700">{product.discount_percentage}</span>
          ) : null}
        </div>
        {outOfStock && <p className="mt-2 text-xs font-bold uppercase text-red-600">Out of stock</p>}
        {product.sizes?.length ? (
          <p className="mt-2 text-xs font-semibold text-gray-500">
            {getSizeLabel(product)}: {product.sizes.join(', ')}
          </p>
        ) : null}
      </div>
    </div>
  );
}
