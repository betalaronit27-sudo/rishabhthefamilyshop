"use client";
import { useMemo } from 'react';
import Header from '../../src/components/Header';
import ProductCard from '../../src/components/ProductCard';
import Footer from '../../src/components/Footer';
import { useProducts } from '../../src/components/useProducts';
import { useStore } from '../../src/components/store/useStore';
import { productMatchesSearch } from '../../src/components/productSearch';

export default function MenPage() {
  const { products } = useProducts();
  const searchQuery = useStore((state) => state.searchQuery);
  const menProducts = useMemo(
    () => products
      .filter((product) => product.category?.toLowerCase() === 'men')
      .filter((product) => productMatchesSearch(product, searchQuery)),
    [products, searchQuery]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="pt-24 pb-12">
        <div className="container mx-auto px-6">
          <div className="text-center mb-12">
            <h1 className="font-orbitron text-5xl font-bold text-[#1a202c] mb-4">Men's Collection</h1>
            <p className="text-gray-600 text-lg">Discover the latest trends in men's fashion</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {menProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {menProducts.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-600">{searchQuery.trim() ? 'No matching men\'s products found.' : 'No men\'s products available yet.'}</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
