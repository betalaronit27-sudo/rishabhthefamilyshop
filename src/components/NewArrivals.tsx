import ProductCard from './ProductCard';
import { Product } from '../components/store/useStore';

interface NewArrivalsProps {
  products: Product[];
  showItems: boolean;
}

export default function NewArrivals({ products, showItems }: NewArrivalsProps) {
  if (!showItems) return null;

  const sortedProducts = [...products].sort((a, b) => new Date(b.dateAdded || '').getTime() - new Date(a.dateAdded || '').getTime());
  const arrivals = sortedProducts.slice(0, 4);

  return (
    <section id="new-arrivals" className="py-20 bg-brand-light">
      <div className="container mx-auto px-6">
        <div className="text-center mb-16 fade-in">
          <h2 className="text-5xl font-heading text-brand-primary uppercase">New Arrivals</h2>
          <p className="text-brand-secondary mt-3 text-lg">Discover the latest trends for the season.</p>
        </div>
        <div id="new-arrivals-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {arrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
