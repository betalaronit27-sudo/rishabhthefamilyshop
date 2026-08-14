"use client";
import { useMemo } from 'react';
import Header from '../../src/components/Header';
import ProductCard from '../../src/components/ProductCard';
import Footer from '../../src/components/Footer';
import { useProducts } from '../../src/components/useProducts';
import { useStore } from '../../src/components/store/useStore';
import { productMatchesSearch } from '../../src/components/productSearch';

export default function WomenPage() {
  const { products } = useProducts();
  const searchQuery = useStore((state) => state.searchQuery);
  const womenProducts = useMemo(
    () => products
      .filter((product) => product.category?.toLowerCase() === 'women')
      .filter((product) => productMatchesSearch(product, searchQuery)),
    [products, searchQuery]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="pt-24 pb-12">
        <div className="container mx-auto px-6">
          <div className="text-center mb-12">
            <h1 className="font-orbitron text-5xl font-bold text-[#1a202c] mb-4">Women's Collection</h1>
            <p className="text-gray-600 text-lg">Elegant and stylish women's fashion</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {womenProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {womenProducts.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-600">{searchQuery.trim() ? 'No matching women\'s products found.' : 'No women\'s products available yet.'}</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
