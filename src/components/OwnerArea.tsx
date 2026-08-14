"use client";
import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import { Product } from './store/useStore';
import { productMatchesSearch } from './productSearch';
import { getSizeOptions, isKidsCategory } from './productSizing';
import { getTotalStock, normalizeSizeStock } from './productStock';
import { getUniqueProductTypes, productMatchesType } from './productTypes';

interface OwnerAreaProps {
  products: Product[];
  setProducts: (products: Product[]) => Promise<Product[] | void> | Product[] | void;
  orders: any[];
  setOrders: (orders: any[]) => void;
  showToast: (message: string, isError?: boolean) => void;
}

function createProductId() {
  return `prod_${Date.now()}`;
}

function buildSizeStockInputs(product: Product) {
  const sizeStock = normalizeSizeStock(product.sizeStock);

  if (Object.keys(sizeStock).length > 0) {
    return Object.entries(sizeStock).reduce<Record<string, string>>((stock, [size, quantity]) => {
      stock[size] = quantity.toString();
      return stock;
    }, {});
  }

  const sizes = product.sizes?.filter(Boolean) || [];
  if (sizes.length === 0) {
    return {};
  }

  const totalStock = getTotalStock(product);
  const baseStock = Math.floor(totalStock / sizes.length);
  const remainder = totalStock % sizes.length;

  return sizes.reduce<Record<string, string>>((stock, size, index) => {
    stock[size] = (baseStock + (index < remainder ? 1 : 0)).toString();
    return stock;
  }, {});
}

const MAX_IMAGE_DIMENSION = 1400;
const IMAGE_QUALITY = 0.78;
const MAX_VIDEO_SIZE_BYTES = 8 * 1024 * 1024;

async function compressImageFile(file: File) {
  if (!file.type.startsWith('image/')) {
    return file;
  }

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image.'));
    };
    img.src = objectUrl;
  });

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) {
    return file;
  }

  context.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', IMAGE_QUALITY);
  });

  if (!blob) {
    return file;
  }

  const filename = file.name.replace(/\.[^.]+$/, '') || 'product-image';
  return new File([blob], `${filename}.jpg`, { type: 'image/jpeg' });
}

export default function OwnerArea({ products, setProducts, orders, setOrders, showToast }: OwnerAreaProps) {
  const [trendResults, setTrendResults] = useState('');
  const [salesAnalysis, setSalesAnalysis] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [productKidsGender, setProductKidsGender] = useState<'boys' | 'girls' | ''>('');
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productMrp, setProductMrp] = useState('');
  const [productStock, setProductStock] = useState('');
  const [productSizeStock, setProductSizeStock] = useState<Record<string, string>>({});
  const [productSizes, setProductSizes] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productGalleryFiles, setProductGalleryFiles] = useState<File[]>([]);
  const [productVideoFile, setProductVideoFile] = useState<File | null>(null);
  const [productImageUrl, setProductImageUrl] = useState('');
  const [productGalleryUrls, setProductGalleryUrls] = useState<string[]>([]);
  const [productVideoUrl, setProductVideoUrl] = useState('');
  const [productMaterial, setProductMaterial] = useState('');
  const [productColor, setProductColor] = useState('');
  const [productFit, setProductFit] = useState('');
  const [productCare, setProductCare] = useState('');
  const [productOccasion, setProductOccasion] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productTypeFilter, setProductTypeFilter] = useState('');
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const isSareeProduct = productName.trim().toLowerCase().includes('saree');
  const isKidsProduct = isKidsCategory(productCategory);
  const sizeOptions = getSizeOptions(productCategory);
  const selectedSizes = productSizes.split(',').map((size) => size.trim()).filter(Boolean);
  const ownerTypeOptions = useMemo(() => {
    const baseProducts = productCategoryFilter === 'all'
      ? products
      : products.filter((product) => product.category === productCategoryFilter);

    return getUniqueProductTypes(baseProducts);
  }, [products, productCategoryFilter]);
  const filteredProducts = products
    .filter((product) => productCategoryFilter === 'all' || product.category === productCategoryFilter)
    .filter((product) => !productTypeFilter || productMatchesType(product, productTypeFilter))
    .filter((product) => productMatchesSearch(product, productSearch));

  const resetForm = () => {
    setProductCategory('');
    setProductKidsGender('');
    setProductName('');
    setProductPrice('');
    setProductMrp('');
    setProductStock('');
    setProductSizeStock({});
    setProductSizes('');
    setProductDescription('');
    setProductImageFile(null);
    setProductGalleryFiles([]);
    setProductVideoFile(null);
    setProductImageUrl('');
    setProductGalleryUrls([]);
    setProductVideoUrl('');
    setProductMaterial('');
    setProductColor('');
    setProductFit('');
    setProductCare('');
    setProductOccasion('');
    setEditingProductId(null);
    const imageInput = document.querySelector('#product-image-upload') as HTMLInputElement | null;
    if (imageInput) imageInput.value = '';
    const galleryInput = document.querySelector('#product-gallery-upload') as HTMLInputElement | null;
    if (galleryInput) galleryInput.value = '';
    const videoInput = document.querySelector('#product-video-upload') as HTMLInputElement | null;
    if (videoInput) videoInput.value = '';
  };

  const readFileAsDataURL = (file: File) => {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        if (typeof result === 'string') {
          resolve(result);
        } else {
          reject(new Error('Invalid image data'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  };

  const handleUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!productCategory || !productName || !productPrice || (isKidsProduct && !productKidsGender) || (isSareeProduct && !productStock) || (!isSareeProduct && !productSizes)) {
      showToast('Please fill out all fields.', true);
      return;
    }

    const sizes = isSareeProduct ? [] : selectedSizes;
    const price = parseFloat(productPrice);
    const compareAtPrice = productMrp ? parseFloat(productMrp) : undefined;
    const sizeStock = isSareeProduct
      ? {}
      : sizes.reduce<Record<string, number>>((stockBySize, size) => {
          stockBySize[size] = Math.max(0, parseInt(productSizeStock[size] || '0', 10));
          return stockBySize;
        }, {});
    const stock = isSareeProduct
      ? parseInt(productStock, 10)
      : Object.values(sizeStock).reduce((sum, quantity) => sum + quantity, 0);

    if (Number.isNaN(price) || Number.isNaN(stock) || stock < 0 || price < 0) {
      showToast('Please enter valid numeric values for price and stock.', true);
      return;
    }

    if (compareAtPrice !== undefined && (Number.isNaN(compareAtPrice) || compareAtPrice <= price)) {
      showToast('MRP must be higher than the selling price, or leave it blank.', true);
      return;
    }

    if (!isSareeProduct && sizes.some((size) => Number.isNaN(parseInt(productSizeStock[size] || '0', 10)))) {
      showToast('Please enter valid availability for every selected size.', true);
      return;
    }

    let imageUrl = productImageUrl;
    let images = productGalleryUrls;
    let videoUrl = productVideoUrl;

    if (productImageFile) {
      try {
        imageUrl = await readFileAsDataURL(productImageFile);
      } catch (error) {
        showToast('Failed to load image.', true);
        return;
      }
    }

    if (productGalleryFiles.length > 0) {
      try {
        images = await Promise.all(productGalleryFiles.map((file) => readFileAsDataURL(file)));
      } catch (error) {
        showToast('Failed to load gallery photos.', true);
        return;
      }
    }

    if (productVideoFile) {
      try {
        videoUrl = await readFileAsDataURL(productVideoFile);
      } catch (error) {
        showToast('Failed to load product video.', true);
        return;
      }
    }

    if (!imageUrl) {
      showToast('Please upload a product image.', true);
      return;
    }

    const nextProducts = editingProductId
      ? products.map((product) =>
          product.id === editingProductId
            ? {
                ...product,
                name: productName,
                price,
                compareAtPrice,
                mrp: compareAtPrice,
                category: productCategory,
                kidsGender: isKidsProduct ? productKidsGender || undefined : undefined,
                sizes,
                stock,
                sizeStock,
                description: productDescription || undefined,
                imageUrl,
                images,
                videoUrl: videoUrl || undefined,
                material: productMaterial,
                color: productColor,
                fit: productFit,
                care: productCare,
                occasion: productOccasion,
              }
            : product
        )
      : [
          ...products,
          {
            id: createProductId(),
            name: productName,
            price,
            compareAtPrice,
            mrp: compareAtPrice,
            category: productCategory,
            kidsGender: isKidsProduct ? productKidsGender || undefined : undefined,
            imageUrl,
            images,
            videoUrl: videoUrl || undefined,
            sizes,
            stock,
            sizeStock,
            description: productDescription || undefined,
            material: productMaterial,
            color: productColor,
            fit: productFit,
            care: productCare,
            occasion: productOccasion,
            dateAdded: new Date().toISOString(),
          },
        ];

    setIsSavingProduct(true);

    try {
      const savedProducts = await setProducts(nextProducts);
      showToast(editingProductId ? 'Product updated successfully.' : `Added "${productName}"!`);
      window.dispatchEvent(new CustomEvent('shopProductsUpdated', {
        detail: { products: Array.isArray(savedProducts) ? savedProducts : nextProducts },
      }));
      resetForm();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to save product.', true);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setProductImageFile(null);

    if (!file) {
      setProductImageUrl(editingProductId ? productImageUrl : '');
      return;
    }

    compressImageFile(file)
      .then((compressedFile) => {
        setProductImageFile(compressedFile);
        return readFileAsDataURL(compressedFile);
      })
      .then(setProductImageUrl)
      .catch(() => showToast('Failed to prepare image. Please choose another photo.', true));
  };

  const toggleSize = (size: string) => {
    const nextSizes = selectedSizes.includes(size)
      ? selectedSizes.filter((item) => item !== size)
      : [...selectedSizes, sizeOptions.find((item) => item === size)].filter(Boolean) as string[];

    setProductSizes(sizeOptions.filter((option) => nextSizes.includes(option)).join(', '));
    setProductSizeStock((current) => {
      const nextStock = { ...current };
      if (nextSizes.includes(size) && nextStock[size] === undefined) {
        nextStock[size] = '0';
      }
      if (!nextSizes.includes(size)) {
        delete nextStock[size];
      }
      return nextStock;
    });
  };

  const handleGalleryChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setProductGalleryFiles([]);

    if (files.length === 0) {
      setProductGalleryUrls(editingProductId ? productGalleryUrls : []);
      return;
    }

    try {
      const compressedFiles = await Promise.all(files.map((file) => compressImageFile(file)));
      setProductGalleryFiles(compressedFiles);
      const previews = await Promise.all(compressedFiles.map((file) => readFileAsDataURL(file)));
      setProductGalleryUrls(previews);
    } catch (error) {
      showToast('Failed to prepare gallery photos. Please choose smaller photos.', true);
    }
  };

  const handleVideoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setProductVideoFile(file);

    if (!file) {
      setProductVideoUrl(editingProductId ? productVideoUrl : '');
      return;
    }

    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setProductVideoFile(null);
      setProductVideoUrl('');
      event.target.value = '';
      showToast('Product video is too large. Please upload a video under 8 MB, or add the product without video.', true);
      return;
    }

    setProductVideoUrl(URL.createObjectURL(file));
  };

  const handleEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setProductCategory(product.category);
    setProductKidsGender(product.category === 'kids' ? product.kidsGender || '' : '');
    setProductName(product.name);
    setProductPrice(product.price.toString());
    setProductMrp((product.compareAtPrice || product.mrp || product.mrp_price || '').toString());
    setProductStock(getTotalStock(product).toString());
    setProductSizeStock(buildSizeStockInputs(product));
    setProductSizes(product.sizes !== undefined ? product.sizes.join(', ') : '');
    setProductDescription(product.description !== undefined ? product.description : '');
    setProductImageUrl(product.imageUrl);
    setProductGalleryUrls(product.images || []);
    setProductVideoUrl(product.videoUrl || '');
    setProductMaterial(product.material || '');
    setProductColor(product.color || '');
    setProductFit(product.fit || '');
    setProductCare(product.care || '');
    setProductOccasion(product.occasion || '');
    setProductImageFile(null);
    setProductGalleryFiles([]);
    setProductVideoFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getTrends = async (category: string) => {
    setTrendResults('<div class="ai-spinner"></div>');
    const prompt = `What are the top 3 current fashion trends for ${category} in India?
    Be specific (e.g., colors, patterns, materials, styles).
    Format as a simple bulleted list.`;

    try {
      const response = await fetch('/api/get-trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (data.text) {
        setTrendResults(data.text.replace(/\*/g, '•').replace(/\n/g, '<br>'));
      } else {
        setTrendResults('<p class="text-red-500">Could not fetch trends.</p>');
      }
    } catch (error) {
      setTrendResults('<p class="text-red-500">Error fetching trends.</p>');
    }
  };

  const handleSalesAnalytics = async (period: number) => {
    setSalesAnalysis('<div class="ai-spinner"></div>');
    setSalesAnalysis(`<p>Sales analysis for last ${period} days would go here.</p>`);
  };

  const markOrdersAsRead = () => {
    const updatedOrders = orders.map((order) => ({ ...order, isNew: false }));
    setOrders(updatedOrders);
    showToast('All orders marked as read.');
  };

  const readApiError = async (response: Response, fallback: string) => {
    const data = await response.json().catch(() => null);
    return data?.error || data?.message || fallback;
  };

  const cleanOrderValue = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

  const orderItemProduct = (item: any) => {
    const itemIds = [item?.id, item?.productId, item?.sku].map((value) => cleanOrderValue(value).toLowerCase()).filter(Boolean);
    const itemName = cleanOrderValue(item?.name).toLowerCase();

    return products.find((product) => {
      const productIds = [product.id, product.productId, product.sku].map((value) => cleanOrderValue(value).toLowerCase()).filter(Boolean);
      return itemIds.some((itemId) => productIds.includes(itemId)) || (itemName && cleanOrderValue(product.name).toLowerCase() === itemName);
    });
  };

  const orderItemImage = (item: any) => {
    const product = orderItemProduct(item);
    return [
      item?.imageUrl,
      item?.productImage,
      item?.image,
      item?.thumbnail,
      ...(Array.isArray(item?.images) ? item.images : []),
      product?.imageUrl,
      ...(Array.isArray(product?.images) ? product.images : []),
    ].map(cleanOrderValue).find(Boolean) || '';
  };

  const orderItemDetails = (item: any) => {
    const product = orderItemProduct(item);
    return {
      name: item?.name || product?.name || 'Product',
      sku: item?.id || product?.id || 'N/A',
      size: item?.selectedSize || 'N/A',
      quantity: Number(item?.quantity || 0),
      price: Number(item?.price || product?.price || 0),
      category: item?.category || product?.category || '',
      color: item?.color || product?.color || '',
      material: item?.material || product?.material || '',
    };
  };

  const updateOrderStatus = async (orderId: string, status: 'new' | 'finished') => {
    const response = await fetch('/api/orders', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status }),
    });

    if (!response.ok) {
      showToast(await readApiError(response, 'Failed to update order.'), true);
      return;
    }

    const data = await response.json().catch(() => ({}));
    const updatedOrders = Array.isArray(data.orders) ? data.orders : orders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            status,
            isNew: status === 'new',
            finishedAt: status === 'finished' ? new Date().toISOString() : undefined,
          }
        : order
    );
    setOrders(updatedOrders);
    localStorage.setItem('shopOrders', JSON.stringify(updatedOrders));
    window.dispatchEvent(new Event('shopOrdersUpdated'));
    showToast(status === 'finished' ? 'Order marked finished.' : 'Order reopened.');
  };

  const deleteOrder = async (orderId: string) => {
    if (!confirm('Delete this order permanently?')) {
      return;
    }

    const response = await fetch('/api/orders', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });

    if (!response.ok) {
      showToast(await readApiError(response, 'Failed to delete order.'), true);
      return;
    }

    const data = await response.json().catch(() => ({}));
    const updatedOrders = Array.isArray(data.orders) ? data.orders : orders.filter((order) => order.id !== orderId);
    setOrders(updatedOrders);
    localStorage.setItem('shopOrders', JSON.stringify(updatedOrders));
    window.dispatchEvent(new Event('shopOrdersUpdated'));
    showToast('Order deleted.');
  };

  const clearOrderHistory = async () => {
    if (!confirm('Clear all order history permanently?')) {
      return;
    }

    const response = await fetch('/api/orders', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clearAll: true }),
    });

    if (!response.ok) {
      showToast(await readApiError(response, 'Failed to clear order history.'), true);
      return;
    }

    setOrders([]);
    localStorage.removeItem('shopOrders');
    localStorage.removeItem('orders');
    window.dispatchEvent(new Event('shopOrdersUpdated'));
    showToast('Order history cleared.');
  };

  const deleteProduct = async (id: string) => {
    if (confirm('Are you sure you want to delete this product?')) {
      try {
        const nextProducts = products.filter((p) => p.id !== id);
        const savedProducts = await setProducts(nextProducts);
        showToast('Product deleted.');
        window.dispatchEvent(new CustomEvent('shopProductsUpdated', {
          detail: { products: Array.isArray(savedProducts) ? savedProducts : nextProducts },
        }));
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Failed to delete product.', true);
      }
    }
  };

  return (
    <section id="owner-area" className="py-20 bg-gray-100">
      <div className="container mx-auto px-6">
        <div className="text-center mb-12 fade-in">
          <h2 className="text-4xl font-heading text-brand-primary uppercase">Owner's Area</h2>
          <p className="text-brand-secondary mt-2">Manage your products.</p>
        </div>

        <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-lg fade-in mb-16">
          <h3 className="text-2xl font-semibold mb-6 text-center font-heading uppercase">Add a New Product</h3>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label htmlFor="product-category-upload" className="block text-brand-secondary mb-2 font-medium">Category (Type)</label>
              <select
                id="product-category-upload"
                value={productCategory}
                onChange={(e) => {
                  setProductCategory(e.target.value);
                  setProductKidsGender('');
                  setProductSizes('');
                  setProductSizeStock({});
                }}
                required
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent bg-white"
              >
                <option value="">Select a Category</option>
                <option value="women">Womens</option>
                <option value="men">Mens</option>
                <option value="kids">Kids</option>
              </select>
            </div>
            {isKidsProduct && (
              <div>
                <label htmlFor="product-kids-gender-upload" className="block text-brand-secondary mb-2 font-medium">Kids Section</label>
                <select
                  id="product-kids-gender-upload"
                  value={productKidsGender}
                  onChange={(e) => setProductKidsGender(e.target.value as 'boys' | 'girls' | '')}
                  required
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent bg-white"
                >
                  <option value="">Select Boys or Girls</option>
                  <option value="boys">Boys</option>
                  <option value="girls">Girls</option>
                </select>
              </div>
            )}
            <div>
              <label htmlFor="product-name-upload" className="block text-brand-secondary mb-2 font-medium">Product Name</label>
              <input
                type="text"
                id="product-name-upload"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                required
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                placeholder="e.g., Men's Cotton T-Shirt"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="product-price-upload" className="block text-brand-secondary mb-2 font-medium">Product Price</label>
                <input
                  type="number"
                  id="product-price-upload"
                  value={productPrice}
                  onChange={(e) => setProductPrice(e.target.value)}
                  required
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., 799"
                />
              </div>
              <div>
                <label htmlFor="product-mrp-upload" className="block text-brand-secondary mb-2 font-medium">MRP / Compare-at Price</label>
                <input
                  type="number"
                  id="product-mrp-upload"
                  value={productMrp}
                  onChange={(e) => setProductMrp(e.target.value)}
                  min="0"
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="Optional, e.g., 999"
                />
              </div>
              {isSareeProduct && (
              <div>
                <label htmlFor="product-stock-upload" className="block text-brand-secondary mb-2 font-medium">Number of Availability</label>
                <input
                  type="number"
                  id="product-stock-upload"
                  value={productStock}
                  onChange={(e) => setProductStock(e.target.value)}
                  required
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., 25"
                />
              </div>
              )}
            </div>
            <div>
              <label className="block text-brand-secondary mb-2 font-medium">{isKidsProduct ? 'Available Ages (Years)' : 'Available Sizes'}</label>
              {isSareeProduct ? (
                <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">
                  Saree detected. Size selection is not required.
                </div>
              ) : (
                <>
                {isKidsProduct && (
                  <p className="mb-3 rounded-lg bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
                    Kids category selected. Choose age ranges in years.
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {sizeOptions.map((size) => (
                    <label key={size} className={`flex cursor-pointer items-center justify-center rounded-lg border px-3 py-3 text-sm font-bold transition ${selectedSizes.includes(size) ? 'border-[#c53030] bg-[#c53030] text-white' : 'border-gray-300 bg-white text-gray-800 hover:border-[#c53030]'}`}>
                      <input
                        type="checkbox"
                        checked={selectedSizes.includes(size)}
                        onChange={() => toggleSize(size)}
                        className="sr-only"
                      />
                      {size}
                    </label>
                  ))}
                </div>
                {selectedSizes.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {selectedSizes.map((size) => (
                      <label key={size} className="block">
                        <span className="mb-1 block text-sm font-semibold text-brand-secondary">{size} Availability</span>
                        <input
                          type="number"
                          min="0"
                          value={productSizeStock[size] ?? ''}
                          onChange={(event) => setProductSizeStock((current) => ({ ...current, [size]: event.target.value }))}
                          required
                          className="w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-2 focus:ring-brand-accent"
                          placeholder={`Available ${size}`}
                        />
                      </label>
                    ))}
                  </div>
                )}
                </>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="product-material-upload" className="block text-brand-secondary mb-2 font-medium">Material / Fabric</label>
                <input
                  type="text"
                  id="product-material-upload"
                  value={productMaterial}
                  onChange={(e) => setProductMaterial(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., 100% cotton, rayon blend"
                />
              </div>
              <div>
                <label htmlFor="product-color-upload" className="block text-brand-secondary mb-2 font-medium">Color</label>
                <input
                  type="text"
                  id="product-color-upload"
                  value={productColor}
                  onChange={(e) => setProductColor(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., Navy blue"
                />
              </div>
              <div>
                <label htmlFor="product-fit-upload" className="block text-brand-secondary mb-2 font-medium">Fit</label>
                <input
                  type="text"
                  id="product-fit-upload"
                  value={productFit}
                  onChange={(e) => setProductFit(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., Regular, relaxed, slim"
                />
              </div>
              <div>
                <label htmlFor="product-occasion-upload" className="block text-brand-secondary mb-2 font-medium">Occasion</label>
                <input
                  type="text"
                  id="product-occasion-upload"
                  value={productOccasion}
                  onChange={(e) => setProductOccasion(e.target.value)}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  placeholder="e.g., Casual, festive, office"
                />
              </div>
            </div>
            <div>
              <label htmlFor="product-care-upload" className="block text-brand-secondary mb-2 font-medium">Care Instructions</label>
              <input
                type="text"
                id="product-care-upload"
                value={productCare}
                onChange={(e) => setProductCare(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                placeholder="e.g., Machine wash cold, dry in shade"
              />
            </div>
            <div>
              <label htmlFor="product-image-upload" className="block text-brand-secondary mb-2 font-medium">Product Image (with model)</label>
              <input
                type="file"
                id="product-image-upload"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-accent file:text-white hover:file:bg-red-700"
              />
              {productImageUrl && (
                <img src={productImageUrl} alt="Preview" className="mt-4 w-full max-h-64 object-cover rounded-md" />
              )}
            </div>
            <div>
              <label htmlFor="product-description-upload" className="block text-brand-secondary mb-2 font-medium">Product Description (Caption, Optional)</label>
              <textarea
                id="product-description-upload"
                rows={4}
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
                placeholder="Add a description if you want..."
              />
            </div>
            <div>
              <label htmlFor="product-gallery-upload" className="block text-brand-secondary mb-2 font-medium">Additional Product Photos</label>
              <input
                type="file"
                id="product-gallery-upload"
                accept="image/*"
                multiple
                onChange={handleGalleryChange}
                className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-accent file:text-white hover:file:bg-red-700"
              />
              {productGalleryUrls.length > 0 && (
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {productGalleryUrls.map((url, index) => (
                    <img key={`${url}-${index}`} src={url} alt={`Gallery preview ${index + 1}`} className="h-28 w-full rounded-md object-cover" />
                  ))}
                </div>
              )}
            </div>
            <div>
              <label htmlFor="product-video-upload" className="block text-brand-secondary mb-2 font-medium">Product Video</label>
              <input
                type="file"
                id="product-video-upload"
                accept="video/*"
                onChange={handleVideoChange}
                className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-accent file:text-white hover:file:bg-red-700"
              />
              {productVideoUrl && (
                <video src={productVideoUrl} controls className="mt-4 max-h-72 w-full rounded-md bg-black object-contain" />
              )}
            </div>
            <div className="flex gap-4">
              <button type="submit" disabled={isSavingProduct} className="w-full bg-[#c53030] text-white font-bold py-3 px-6 rounded-lg hover:bg-red-700 transition duration-300 disabled:cursor-not-allowed disabled:opacity-60">
                {isSavingProduct ? 'Saving...' : editingProductId ? 'Update Product' : 'Add Product'}
              </button>
              <button type="button" onClick={resetForm} className="w-full bg-[#fed7d7] text-[#832828] font-semibold py-3 px-6 rounded-lg hover:bg-[#fbb6b6] transition duration-300">
                {editingProductId ? 'Cancel Edit' : 'Reset'}
              </button>
            </div>
          </form>
        </div>

        <div className="max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-lg fade-in my-16">
          <h3 className="text-2xl font-semibold mb-6 text-center font-heading uppercase">✨ Discover Fashion Trends</h3>
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <button onClick={() => getTrends('women')} className="trend-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Women's Trends</button>
            <button onClick={() => getTrends('men')} className="trend-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Men's Trends</button>
            <button onClick={() => getTrends('kids')} className="trend-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Kids' Trends</button>
          </div>
          <div id="trend-results" className="mt-4 p-4 bg-gray-50 rounded-lg min-h-[150px] text-brand-secondary whitespace-pre-line">
            {trendResults || 'Click a button to find the latest fashion trends in India.'}
          </div>
        </div>

        <div className="max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-lg fade-in my-16">
          <h3 className="text-2xl font-semibold mb-6 text-center font-heading uppercase">📈 Sales Analytics</h3>
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <button onClick={() => handleSalesAnalytics(7)} className="sales-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Last 7 Days</button>
            <button onClick={() => handleSalesAnalytics(30)} className="sales-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Last 30 Days</button>
            <button onClick={() => handleSalesAnalytics(365)} className="sales-btn bg-[#c53030] text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Last Year</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <canvas id="salesChart"></canvas>
            </div>
            <div id="sales-analysis" className="mt-4 p-4 bg-gray-50 rounded-lg min-h-[200px] text-brand-secondary whitespace-pre-line">
              {salesAnalysis || 'Select a period to analyze sales.'}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto bg-white p-8 rounded-lg shadow-lg fade-in mt-16">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-2xl font-semibold text-center font-heading uppercase">📋 Order History</h3>
            <div className="flex flex-wrap gap-2">
              <button onClick={markOrdersAsRead} className="bg-green-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-green-700 transition">Mark all as read</button>
              <button onClick={clearOrderHistory} className="bg-red-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-red-700 transition">Clear history</button>
            </div>
          </div>
          <div id="order-history-list" className="space-y-4">
            {orders.length === 0 ? (
              <p className="text-brand-secondary text-center">No orders yet.</p>
            ) : (
              orders.map(order => (
                <div key={order.id} className={`bg-gray-50 p-4 rounded-lg shadow-sm ${order.isNew ? 'new-order-highlight' : ''}`}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">{new Date(order.date).toLocaleString('en-IN')}</span>
                    <span className="font-bold text-lg text-brand-primary">₹{order.total.toFixed(2)}</span>
                  </div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${order.status === 'finished' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {order.status === 'finished' ? 'Finished' : 'New'}
                    </span>
                    {(order.lifecycleStatus || 'placed') !== 'placed' && (
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                        order.lifecycleStatus === 'cancelled'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {order.lifecycleStatus === 'cancelled' ? 'Cancelled' : 'Return requested'}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={(order.lifecycleStatus || 'placed') !== 'placed'}
                      onClick={() => updateOrderStatus(order.id, order.status === 'finished' ? 'new' : 'finished')}
                      className={`rounded-lg px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-gray-400 ${order.status === 'finished' ? 'bg-gray-600 hover:bg-gray-700' : 'bg-green-600 hover:bg-green-700'}`}
                    >
                      {order.lifecycleStatus === 'cancelled' ? 'Cancelled' : order.status === 'finished' ? 'Reopen' : 'Finish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOrder(order.id)}
                      className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                    >
                      Delete
                    </button>
                  </div>
                  <p className="text-sm text-brand-secondary"><strong>Customer:</strong> {order.customerName} ({order.customerEmail})</p>
                  {order.customerPhone && <p className="text-sm text-brand-secondary"><strong>Phone:</strong> {order.customerPhone}</p>}
                  <p className="text-sm text-brand-secondary"><strong>Address:</strong> {order.address}</p>
                  {order.shipment?.status === 'failed' && (
                    <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">
                      <strong>Shipmozo:</strong> Sync failed. {order.shipment.error}
                    </p>
                  )}
                  {order.shipment && order.shipment.status !== 'failed' && (
                    <p className="mt-2 rounded-md bg-green-50 p-2 text-sm text-green-700">
                      <strong>Shipmozo:</strong> Synced
                    </p>
                  )}
                  {order.cancellation?.status && (
                    <p className={`mt-2 rounded-md p-2 text-sm ${
                      order.cancellation.error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
                    }`}>
                      <strong>Shipmozo cancellation:</strong> {order.cancellation.error || order.cancellation.status}
                    </p>
                  )}
                  {order.cancellation?.stockRestore?.status === 'failed' && (
                    <p className="mt-2 rounded-md bg-red-50 p-2 text-sm text-red-700">
                      <strong>Stock restore:</strong> Failed. {order.cancellation.stockRestore.error}
                    </p>
                  )}
                  <div className="mt-3 grid gap-3">
                    {order.items.map((item: any, index: number) => {
                      const imageUrl = orderItemImage(item);
                      const details = orderItemDetails(item);

                      return (
                        <div key={`${order.id}-${item.id || index}-${item.selectedSize || ''}`} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                          {imageUrl ? (
                            <img src={imageUrl} alt={details.name} className="h-20 w-14 rounded-md object-cover" />
                          ) : (
                            <div className="flex h-20 w-14 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-500">No image</div>
                          )}
                          <div className="min-w-0 text-sm">
                            <p className="font-bold text-gray-950">{details.name}</p>
                            <p className="text-xs text-gray-500">SKU: {details.sku}</p>
                            {(details.category || details.color || details.material) && (
                              <p className="text-xs text-gray-500">{[details.category, details.color, details.material].filter(Boolean).join(' / ')}</p>
                            )}
                            <p className="text-gray-700">
                              Size: {details.size} | Qty: {details.quantity} | Rs. {details.price.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-16 mb-6 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <h3 className="text-2xl font-semibold text-center text-[#c53030] font-heading uppercase lg:text-left">Manage Uploaded Products</h3>
            <input
              type="search"
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#c53030] lg:max-w-sm"
              placeholder="Search products by name, category, material..."
            />
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-gray-500">Category</span>
              <select
                value={productCategoryFilter}
                onChange={(event) => {
                  setProductCategoryFilter(event.target.value);
                  setProductTypeFilter('');
                }}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#c53030]"
              >
                <option value="all">All categories</option>
                <option value="women">Womens</option>
                <option value="men">Mens</option>
                <option value="kids">Kids</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.16em] text-gray-500">Product type</span>
              <select
                value={productTypeFilter}
                onChange={(event) => setProductTypeFilter(event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#c53030]"
              >
                <option value="">All product types</option>
                {ownerTypeOptions.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setProductCategoryFilter('all');
                  setProductTypeFilter('');
                  setProductSearch('');
                }}
                className="w-full rounded-lg bg-[#1a202c] px-4 py-3 text-sm font-bold text-white hover:bg-gray-800"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>
        <div id="uploaded-products-gallery" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full rounded-lg bg-white p-8 text-center text-brand-secondary shadow">
              No uploaded products match your search.
            </div>
          ) : filteredProducts.map(product => (
            <div key={product.id} className="bg-white p-4 rounded-lg shadow relative">
              <button type="button" onClick={() => setPreviewProduct(product)} className="mb-4 block w-full overflow-hidden rounded-md text-left">
                <img src={product.imageUrl} alt={product.name} className="w-full h-64 object-cover transition hover:scale-105" />
              </button>
              <h3 className="text-lg font-semibold">{product.name}</h3>
              <div className="mt-3 space-y-2 text-xs font-semibold text-gray-600">
                {product.category === 'kids' && product.kidsGender && (
                  <p className="rounded bg-blue-50 px-2 py-1 text-blue-700">Kids: {product.kidsGender === 'boys' ? 'Boys' : 'Girls'}</p>
                )}
                <p className="rounded bg-gray-100 px-2 py-1">Total availability: {getTotalStock(product)}</p>
                {Object.keys(normalizeSizeStock(product.sizeStock)).length > 0 && (
                  <p className="rounded bg-gray-100 px-2 py-1">
                    {Object.entries(normalizeSizeStock(product.sizeStock)).map(([size, quantity]) => `${size}: ${quantity}`).join(' / ')}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {product.mrp_price && product.mrp_price > product.price ? (
                  <span className="text-sm font-semibold text-gray-400 line-through">Rs. {product.mrp_price}</span>
                ) : null}
                <span className="text-brand-secondary">Rs. {product.price}</span>
                {product.discount_percentage ? (
                  <span className="rounded bg-green-50 px-2 py-1 text-xs font-bold text-green-700">{product.discount_percentage}</span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setPreviewProduct(product)}
                className="mt-3 w-full rounded-lg border border-[#c53030] px-3 py-2 text-sm font-bold text-[#c53030] hover:bg-red-50"
              >
                View Photos
              </button>
              <div className="absolute top-2 right-2 flex gap-2">
                <button
                  onClick={() => handleEditProduct(product)}
                  className="bg-[#c53030] text-white rounded-full px-3 py-1 text-xs font-semibold hover:bg-red-700 transition"
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteProduct(product.id)}
                  className="bg-[#c53030] text-white rounded-full w-8 h-8 flex items-center justify-center font-bold hover:bg-red-700 transition"
                >
                  &times;
                </button>
              </div>
            </div>
          ))}
        </div>
        {previewProduct && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
            <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-lg bg-white p-5 shadow-2xl">
              <div className="mb-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-bold text-brand-primary">{previewProduct.name}</h3>
                  <p className="text-sm font-semibold text-brand-secondary">Uploaded product media</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewProduct(null)}
                  className="rounded-full bg-gray-100 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-200"
                >
                  Close
                </button>
              </div>
              <img src={previewProduct.imageUrl} alt={previewProduct.name} className="max-h-[65vh] w-full rounded-lg bg-gray-100 object-contain" />
              {previewProduct.images && previewProduct.images.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {previewProduct.images.map((url, index) => (
                    <a key={`${url}-${index}`} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-gray-200">
                      <img src={url} alt={`${previewProduct.name} gallery ${index + 1}`} className="h-36 w-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
              {previewProduct.videoUrl && (
                <video src={previewProduct.videoUrl} controls className="mt-4 max-h-96 w-full rounded-lg bg-black object-contain" />
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
