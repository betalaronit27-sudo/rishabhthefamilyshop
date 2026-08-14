"use client";
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  mrp?: number;
  category: 'men' | 'women' | 'kids';
  imageUrl: string;
  description: string;
  sizes?: string[];
  stock?: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    compareAtPrice: '',
    category: 'men' as const,
    imageUrl: '',
    description: '',
    size: '',
    availability: true,
  });

  useEffect(() => {
    setIsAuthenticated(true);

    fetch('/api/products', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        setProducts(Array.isArray(data.products) ? data.products : []);
      })
      .catch(() => {
        alert('Failed to load products.');
      });
  }, [router]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        setFormData(prev => ({ ...prev, imageUrl: result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as any;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const saveProducts = async (nextProducts: Product[]) => {
    const response = await fetch('/api/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products: nextProducts }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || 'Failed to save products. Log in through the owner area first.');
    }

    setProducts(Array.isArray(data.products) ? data.products : nextProducts);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.imageUrl) {
      alert('Please upload a product image file.');
      return;
    }

    const price = parseInt(formData.price, 10);
    const compareAtPrice = formData.compareAtPrice ? parseInt(formData.compareAtPrice, 10) : undefined;

    if (Number.isNaN(price) || price < 0) {
      alert('Please enter a valid selling price.');
      return;
    }

    if (compareAtPrice !== undefined && (Number.isNaN(compareAtPrice) || compareAtPrice <= price)) {
      alert('MRP must be higher than the selling price, or leave it blank.');
      return;
    }

    const newProduct: Product = {
      id: Date.now().toString(),
      name: formData.name,
      price,
      compareAtPrice,
      mrp: compareAtPrice,
      category: formData.category,
      imageUrl: formData.imageUrl,
      description: formData.description,
      sizes: formData.size.split(',').map((size) => size.trim()).filter(Boolean),
      stock: formData.availability ? 1 : 0,
    };

    const updatedProducts = [...products, newProduct];
    try {
      await saveProducts(updatedProducts);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to save product.');
      return;
    }

    // Reset form
    setFormData({
      name: '',
      price: '',
      compareAtPrice: '',
      category: 'men',
      imageUrl: '',
      description: '',
      size: '',
      availability: true,
    });

    alert('Product added successfully!');
  };

  const handleDelete = async (id: string) => {
    const updatedProducts = products.filter(p => p.id !== id);
    try {
      await saveProducts(updatedProducts);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to delete product.');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/owners/logout', { method: 'POST' }).catch(() => undefined);
    router.push('/login');
  };

  if (!isAuthenticated) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 pt-20">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="font-orbitron text-4xl font-bold text-[#1a202c]">Admin Dashboard</h1>
            <p className="text-gray-600 mt-2">Manage products for all sections</p>
          </div>
          <div className="flex gap-4">
            <Link href="/" className="bg-gray-400 text-white px-4 py-2 rounded-lg hover:bg-gray-500 transition-colors">
              Back to Store
            </Link>
            <button
              onClick={handleLogout}
              className="bg-[#c53030] text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
            >
              <LogOut size={18} />
              Logout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form Section */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="font-orbitron text-2xl font-bold text-[#1a202c] mb-6">Add New Product</h2>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Product Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Price *</label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">MRP / Compare-at Price</label>
                  <input
                    type="number"
                    name="compareAtPrice"
                    value={formData.compareAtPrice}
                    onChange={handleInputChange}
                    placeholder="Optional, must be higher than price"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  >
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="kids">Kids</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Product Image *</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    required
                    className="w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#c53030] file:text-white hover:file:bg-red-700"
                  />
                  {formData.imageUrl && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-500 mb-2">Preview:</p>
                      <img src={formData.imageUrl} alt="Product preview" className="h-40 w-full object-cover rounded-lg border border-gray-200" />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Description *</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    required
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#1a202c] mb-1">Size *</label>
                  <input
                    type="text"
                    name="size"
                    value={formData.size}
                    onChange={handleInputChange}
                    required
                    placeholder="e.g., S, M, L, XL"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#c53030]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="availability"
                    name="availability"
                    checked={formData.availability}
                    onChange={handleInputChange}
                    className="w-4 h-4"
                  />
                  <label htmlFor="availability" className="text-sm font-semibold text-[#1a202c]">
                    Available
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#c53030] text-white py-2 rounded-lg font-heading font-bold uppercase hover:bg-red-700 transition-colors"
                >
                  Add Product
                </button>
              </form>
            </div>
          </div>

          {/* Products List Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="font-orbitron text-2xl font-bold text-[#1a202c] mb-6">
                Products ({products.length})
              </h2>

              <div className="space-y-4 max-h-[800px] overflow-y-auto">
                {products.length === 0 ? (
                  <p className="text-gray-600 text-center py-8">No products added yet</p>
                ) : (
                  products.map((product) => (
                    <div key={product.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1">
                          <h3 className="font-heading font-bold text-[#1a202c] mb-1">{product.name}</h3>
                          <p className="text-sm text-gray-600 mb-2">{product.description}</p>
                          <div className="flex gap-4 text-sm">
                            <span className="bg-gray-100 px-2 py-1 rounded">{product.category}</span>
                            <span className="bg-gray-100 px-2 py-1 rounded">₹{product.price}</span>
                            <span className="bg-gray-100 px-2 py-1 rounded">Size: {product.sizes?.join(', ') || 'N/A'}</span>
                            <span className={`px-2 py-1 rounded ${(product.stock ?? 0) > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {(product.stock ?? 0) > 0 ? 'Available' : 'Out of Stock'}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="bg-red-100 text-red-700 px-3 py-2 rounded-lg hover:bg-red-200 transition-colors text-sm font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
