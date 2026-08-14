"use client";
import { useMemo, useState } from 'react';
import Header from '../../src/components/Header';
import ProductCard from '../../src/components/ProductCard';
import Footer from '../../src/components/Footer';
import { useProducts } from '../../src/components/useProducts';
import { useStore } from '../../src/components/store/useStore';
import { productMatchesSearch } from '../../src/components/productSearch';

export default function KidsPage() {
  const { products } = useProducts();
  const searchQuery = useStore((state) => state.searchQuery);
  const [kidsGender, setKidsGender] = useState<'all' | 'boys' | 'girls'>('all');
  const kidsProducts = useMemo(
    () => products
      .filter((product) => product.category?.toLowerCase() === 'kids')
      .filter((product) => kidsGender === 'all' || product.kidsGender === kidsGender)
      .filter((product) => productMatchesSearch(product, searchQuery)),
    [products, kidsGender, searchQuery]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="pt-24 pb-12">
        <div className="container mx-auto px-6">
          <div className="text-center mb-12">
            <h1 className="font-orbitron text-5xl font-bold text-[#1a202c] mb-4">Kids' Collection</h1>
            <p className="text-gray-600 text-lg">Fun and comfortable clothing for kids</p>
          </div>

          <div className="mb-10 flex flex-wrap justify-center gap-3">
            {[
              ['all', 'All Kids'],
              ['boys', 'Boys'],
              ['girls', 'Girls'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setKidsGender(value as 'all' | 'boys' | 'girls')}
                className={`rounded-full px-5 py-3 text-sm font-bold transition ${kidsGender === value ? 'bg-[#c53030] text-white' : 'border border-[#c53030] bg-white text-[#1a202c] hover:bg-red-50'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {kidsProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {kidsProducts.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-600">{searchQuery.trim() ? 'No matching kids\' products found.' : 'No kids\' products available yet.'}</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
