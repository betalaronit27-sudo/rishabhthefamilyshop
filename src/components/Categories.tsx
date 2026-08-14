"use client";

import { Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Product } from './store/useStore';
import { getUniqueProductTypes } from './productTypes';

type CategoryKey = 'men' | 'women' | 'kids';
type KidsGender = 'boys' | 'girls';

interface CategoriesProps {
  products: Product[];
  onSelectCategory: (
    category: CategoryKey,
    options?: { kidsGender?: KidsGender | null; productQuery?: string }
  ) => void;
}

const categoryCards: {
  key: CategoryKey;
  title: string;
  description: string;
  image: string;
  delay?: string;
}[] = [
  {
    key: 'men',
    title: 'Mens',
    description: 'Tailored essentials, daily wear and occasion-ready picks.',
    image: 'https://images.pexels.com/photos/1043474/pexels-photo-1043474.jpeg?auto=compress&cs=tinysrgb&w=900',
  },
  {
    key: 'women',
    title: 'Womens',
    description: 'Elegant styles for work, festive days and everyday comfort.',
    image: 'https://images.pexels.com/photos/1845233/pexels-photo-1845233.jpeg?auto=compress&cs=tinysrgb&w=900',
    delay: '120ms',
  },
  {
    key: 'kids',
    title: 'Kids',
    description: 'Comfort-first outfits for boys and girls.',
    image: 'https://images.pexels.com/photos/35188/child-childrens-baby-children-s.jpg?auto=compress&cs=tinysrgb&w=900',
    delay: '240ms',
  },
];

export default function Categories({ products, onSelectCategory }: CategoriesProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null);
  const activeCard = categoryCards.find((card) => card.key === activeCategory);
  const activeProducts = useMemo(
    () => products.filter((product) => product.category === activeCategory),
    [products, activeCategory],
  );
  const productTypes = useMemo(
    () => getUniqueProductTypes(activeProducts),
    [activeProducts],
  );

  const choose = (category: CategoryKey, options?: { kidsGender?: KidsGender | null; productQuery?: string }) => {
    onSelectCategory(category, options);
    setActiveCategory(null);
  };

  return (
    <section id="categories" className="bg-brand-background py-12 sm:py-16 lg:py-20">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mb-10 text-center fade-in sm:mb-12 lg:mb-16">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-[#c53030]">Shop by need</p>
          <h2 className="text-3xl font-heading text-brand-primary uppercase sm:text-4xl lg:text-5xl">Our Collections</h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-brand-secondary sm:text-lg">Pick a department, then choose the exact section or product type you want to browse.</p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {categoryCards.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveCategory(card.key)}
              className="category-card h-[360px] rounded-lg text-left fade-in sm:h-[460px] lg:h-[560px]"
              style={{ transitionDelay: card.delay, backgroundImage: `url('${card.image}')` }}
            >
              <div className="category-content">
                <h3 className="text-3xl font-heading uppercase sm:text-4xl">{card.title}</h3>
                <p className="mt-3 max-w-xs text-sm font-semibold normal-case tracking-normal text-white/90">{card.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeCategory && activeCard && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-lg bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-5 sm:p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c53030]">{activeCard.title} collection</p>
                <h3 className="mt-2 text-2xl font-bold text-[#1a202c]">What are you looking for?</h3>
              </div>
              <button type="button" onClick={() => setActiveCategory(null)} className="rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900" aria-label="Close category chooser">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              {activeCategory === 'kids' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => choose('kids', { kidsGender: 'boys' })} className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-left font-bold text-blue-800 hover:border-blue-500">
                    Boys
                    <span className="mt-1 block text-sm font-semibold text-blue-700">Show boys clothing only</span>
                  </button>
                  <button type="button" onClick={() => choose('kids', { kidsGender: 'girls' })} className="rounded-lg border border-pink-200 bg-pink-50 p-4 text-left font-bold text-pink-800 hover:border-pink-500">
                    Girls
                    <span className="mt-1 block text-sm font-semibold text-pink-700">Show girls clothing only</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => choose(activeCategory, { kidsGender: null, productQuery: '' })}
                className="flex w-full items-center justify-between rounded-lg border border-gray-200 p-4 text-left font-bold text-[#1a202c] hover:border-[#c53030] hover:bg-red-50"
              >
                View all {activeCard.title}
                <Search size={18} className="text-[#c53030]" />
              </button>

              {productTypes.length > 0 && (
                <div>
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-gray-500">Popular product types</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {productTypes.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => choose(activeCategory, { kidsGender: null, productQuery: type })}
                        className="rounded-lg border border-gray-200 px-4 py-3 text-sm font-bold text-gray-800 hover:border-[#c53030] hover:bg-red-50"
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
