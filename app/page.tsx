"use client";
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Header from '../src/components/Header';
import Hero from '../src/components/Hero';
import Features from '../src/components/Features';
import NewArrivals from '../src/components/NewArrivals';
import Categories from '../src/components/Categories';
import Products from '../src/components/Products';
import Contact from '../src/components/Contact';
import Cart from '../src/components/Cart';
import Toast from '../src/components/Toast';
import { useStore } from '../src/components/store/useStore';
import { useProducts } from '../src/components/useProducts';
import { productMatchesSearch } from '../src/components/productSearch';
import { productMatchesType } from '../src/components/productTypes';

type CategoryFilter = 'all' | 'men' | 'women' | 'kids';
type KidsGenderFilter = 'boys' | 'girls' | null;

type SortOption = 'newest' | 'priceLow' | 'priceHigh';

export default function Home() {
  const router = useRouter();
  const { isCartOpen, searchQuery, setSearchQuery } = useStore();
  const { products } = useProducts();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [selectedKidsGender, setSelectedKidsGender] = useState<KidsGenderFilter>(null);
  const [productFocus, setProductFocus] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(null);
  const [shouldScrollToProducts, setShouldScrollToProducts] = useState(false);

  // Show toast
  const showToast = (message: string, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => setToast(null), 3000);
  };

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredProducts = useMemo(() => {
    const min = minPrice === '' ? null : Number(minPrice);
    const max = maxPrice === '' ? null : Number(maxPrice);

    return products
      .filter((product) => selectedCategory === 'all' || product.category === selectedCategory)
      .filter((product) => selectedCategory !== 'kids' || !selectedKidsGender || product.kidsGender === selectedKidsGender)
      .filter((product) => !productFocus || productMatchesType(product, productFocus))
      .filter((product) => min === null || Number.isNaN(min) || product.price >= min)
      .filter((product) => max === null || Number.isNaN(max) || product.price <= max)
      .filter((product) => productMatchesSearch(product, searchQuery));
  }, [products, selectedCategory, selectedKidsGender, productFocus, minPrice, maxPrice, searchQuery]);

  useEffect(() => {
    const checkoutSuccess = sessionStorage.getItem('shopCheckoutSuccess');

    if (checkoutSuccess) {
      sessionStorage.removeItem('shopCheckoutSuccess');
      showToast(checkoutSuccess);
    }

    if (!searchQuery.trim()) {
      return;
    }

    setSelectedCategory('all');
    setSelectedKidsGender(null);
    setProductFocus('');
    const timeout = window.setTimeout(() => {
      const productsSection = document.getElementById('products');
      productsSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);

    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    const handleSearchSubmitted = () => {
      setSelectedCategory('all');
      setSelectedKidsGender(null);
      setProductFocus('');
    };

    window.addEventListener('shopSearchSubmitted', handleSearchSubmitted);
    return () => window.removeEventListener('shopSearchSubmitted', handleSearchSubmitted);
  }, []);

  const sortedProducts = useMemo(() => {
    return [...filteredProducts].sort((a, b) => {
      if (sortOption === 'priceLow') {
        return a.price - b.price;
      }
      if (sortOption === 'priceHigh') {
        return b.price - a.price;
      }
      return new Date(b.dateAdded || 0).getTime() - new Date(a.dateAdded || 0).getTime();
    });
  }, [filteredProducts, sortOption]);

  useEffect(() => {
    if (selectedCategory !== 'all' || shouldScrollToProducts) {
      const timeout = window.setTimeout(() => {
        const element = document.getElementById(`${selectedCategory}-products`) || document.getElementById('products');
        element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setShouldScrollToProducts(false);
      }, 120);

      return () => window.clearTimeout(timeout);
    }
  }, [selectedCategory, selectedKidsGender, productFocus, shouldScrollToProducts]);

  const selectCategory = (category: CategoryFilter) => {
    setSelectedCategory(category);
    setSelectedKidsGender(null);
    setProductFocus('');
  };

  const selectCategoryFromChooser = (
    category: 'men' | 'women' | 'kids',
    options?: { kidsGender?: 'boys' | 'girls' | null; productQuery?: string }
  ) => {
    setSelectedCategory(category);
    setSelectedKidsGender(category === 'kids' ? options?.kidsGender || null : null);
    setProductFocus(options?.productQuery || '');
    setShouldScrollToProducts(true);
  };

  const selectedLabel = selectedCategory === 'all'
    ? 'All Products'
    : `${selectedCategory === 'men' ? 'Mens' : selectedCategory === 'women' ? 'Womens' : selectedKidsGender === 'boys' ? 'Kids Boys' : selectedKidsGender === 'girls' ? 'Kids Girls' : 'Kids'}${productFocus ? ` / ${productFocus}` : ''}`;

  return (
    <main id="home" className="bg-brand-background text-brand-primary font-sans">
      <Header />
      <Hero />

      <section className="bg-white py-12 sm:py-16">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] items-center">
            <div className="space-y-6">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-[#1a202c] uppercase">Born from family, built for style.</h2>
              <p className="max-w-2xl text-base sm:text-lg text-brand-secondary leading-relaxed">
                At Rishabh The Family Shop we bring premium fabrics, bold design and everyday comfort together. Shop curated collections for Men, Women and Kids with confidence.
              </p>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => scrollToSection('home')} className="px-6 py-3 rounded-full bg-[#c53030] text-white font-semibold hover:bg-red-700 transition">Home</button>
                <button onClick={() => scrollToSection('categories')} className="px-6 py-3 rounded-full bg-[#1a202c] text-white font-semibold hover:bg-gray-800 transition">Shop</button>
                <button onClick={() => scrollToSection('products')} className="px-6 py-3 rounded-full border border-[#c53030] text-[#c53030] font-semibold hover:bg-[#fee2e2] transition">New Collections</button>
                <button onClick={() => scrollToSection('contact')} className="px-6 py-3 rounded-full bg-white text-[#1a202c] border border-[#c53030] font-semibold hover:bg-gray-100 transition">Contact</button>
              </div>
            </div>
            <div className="rounded-[2rem] overflow-hidden bg-brand-light shadow-xl border border-gray-200">
              <img
                src="https://images.pexels.com/photos/2983464/pexels-photo-2983464.jpeg?auto=compress&cs=tinysrgb&w=1200"
                alt="Family fashion"
                className="w-full h-full object-cover min-h-[300px] sm:min-h-[420px]"
              />
            </div>
          </div>
        </div>
      </section>

      <Features />

      <section className="py-12 sm:py-16 bg-brand-light">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-8">
            <div>
              <h2 className="text-3xl sm:text-4xl font-heading font-bold text-brand-primary uppercase">Browse by collection</h2>
              <p className="text-brand-secondary mt-2">Tap a category to jump directly to it and see matching products.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(['all', 'men', 'women', 'kids'] as CategoryFilter[]).map((category) => (
                <button
                  key={category}
                  onClick={() => selectCategory(category)}
                  className={`rounded-full px-5 py-3 text-sm font-semibold transition ${selectedCategory === category ? 'bg-[#c53030] text-white' : 'bg-white text-[#1a202c] border border-[#c53030]'}`}
                >
                  {category === 'all' ? 'All' : category === 'men' ? 'Mens' : category === 'women' ? 'Womens' : 'Kids'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
            <div className="font-semibold text-brand-secondary">Showing {selectedLabel}</div>
            <div className="flex flex-wrap gap-3 items-center">
              <label className="text-sm font-semibold uppercase tracking-[.16em] text-[#6b7280]" htmlFor="min-price-filter">Price</label>
              <input
                id="min-price-filter"
                type="number"
                min="0"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                className="w-28 rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#c53030]"
                placeholder="Min"
              />
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                className="w-28 rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#c53030]"
                placeholder="Max"
              />
              <select value={sortOption} onChange={(e) => setSortOption(e.target.value as SortOption)} className="rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#c53030]">
                <option value="newest">Newest</option>
                <option value="priceLow">Price: Low to High</option>
                <option value="priceHigh">Price: High to Low</option>
              </select>
              {(minPrice || maxPrice) && (
                <button
                  type="button"
                  onClick={() => {
                    setMinPrice('');
                    setMaxPrice('');
                  }}
                  className="rounded-lg bg-[#1a202c] px-4 py-3 text-sm font-semibold text-white hover:bg-gray-800"
                >
                  Clear Price
                </button>
              )}
            </div>
          </div>
          {searchQuery.trim() && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-100 bg-white p-5 shadow-sm">
              <div className="text-brand-secondary">
                Search results for <span className="font-semibold text-brand-primary">"{searchQuery.trim()}"</span>
              </div>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="rounded-lg bg-[#1a202c] px-4 py-2 text-sm font-semibold text-white hover:bg-gray-800"
              >
                Clear Search
              </button>
            </div>
          )}
        </div>
      </section>

      <Categories products={products} onSelectCategory={selectCategoryFromChooser} />
      <Products products={sortedProducts} selectedCategory={selectedCategory} searchQuery={searchQuery} selectedLabel={selectedLabel} />
      <Contact showToast={showToast} />
      {isCartOpen && <Cart onCheckout={() => router.push('/checkout')} />}
      {toast && <Toast message={toast.message} isError={toast.isError} />}
    </main>
  );
}
