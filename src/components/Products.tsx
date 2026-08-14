import ProductCard from './ProductCard';
import { Product } from './store/useStore';

interface ProductsProps {
  products: Product[];
  selectedCategory: string | null;
  searchQuery?: string;
  selectedLabel?: string;
}

export default function Products({ products, selectedCategory, searchQuery = '', selectedLabel }: ProductsProps) {
  const hasSearch = Boolean(searchQuery.trim());
  const menProducts = products.filter((product) => product.category === 'men');
  const womenProducts = products.filter((product) => product.category === 'women');
  const kidsProducts = products.filter((product) => product.category === 'kids');

  if (!selectedCategory || selectedCategory === 'all') {
    return (
      <section id="products" className="py-12 sm:py-16 lg:py-20 bg-brand-light">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto fade-in mb-12">
            <p className="text-xs sm:text-sm uppercase tracking-[0.22em] sm:tracking-[0.35em] text-[#c53030] mb-4">{hasSearch ? 'Shortlisted matches' : 'New arrivals waiting'}</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading text-brand-primary uppercase">{hasSearch ? 'Search Results' : 'All Products'}</h2>
            <p className="mt-4 text-base sm:text-lg text-brand-secondary">
              {hasSearch ? 'Products matching your search are shown below.' : 'Browse every uploaded item, or choose Mens, Womens or Kids above to filter the collection.'}
            </p>
          </div>

          {products.length === 0 ? (
            <div className="rounded-lg bg-white p-8 text-center text-brand-secondary shadow-sm">
              {hasSearch ? 'No products match your search.' : 'No products available yet.'}
            </div>
          ) : (
            <div id="all-products-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <div id="products">
      {selectedCategory === 'women' && (
        <section id="women-products" className="product-section py-12 sm:py-16 lg:py-20 bg-brand-light">
          <div className="container mx-auto px-4 sm:px-6">
            <div className="text-center mb-12 fade-in">
              <h2 className="text-3xl sm:text-4xl font-heading text-brand-primary uppercase">{selectedLabel || 'Womens Collection'}</h2>
            </div>
            <div id="women-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {womenProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {selectedCategory === 'men' && (
        <section id="men-products" className="product-section py-12 sm:py-16 lg:py-20 bg-brand-background">
          <div className="container mx-auto px-4 sm:px-6">
            <div className="text-center mb-12 fade-in">
              <h2 className="text-3xl sm:text-4xl font-heading text-brand-primary uppercase">{selectedLabel || 'Mens Collection'}</h2>
            </div>
            <div id="men-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {menProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {selectedCategory === 'kids' && (
        <section id="kids-products" className="product-section py-12 sm:py-16 lg:py-20 bg-brand-light">
          <div className="container mx-auto px-4 sm:px-6">
            <div className="text-center mb-12 fade-in">
              <h2 className="text-3xl sm:text-4xl font-heading text-brand-primary uppercase">{selectedLabel || 'Kids Collection'}</h2>
            </div>
            <div id="kids-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {kidsProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
