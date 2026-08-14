"use client";
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuth } from '../../../src/components/SecurityProvider';
import OwnerArea from '../../../src/components/OwnerArea';
import { Order, Product, useStore } from '../../../src/components/store/useStore';
import { useProducts } from '../../../src/components/useProducts';

interface CustomerMessage {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  orderNo?: string;
  message: string;
  date: string;
  status?: string;
}

type TabType = 'products' | 'messages' | 'orders';

function cleanOrderValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export default function OwnerWorkspacePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersError, setOrdersError] = useState('');
  const [messages, setMessages] = useState<CustomerMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const { products, refreshProducts } = useProducts();
  const setStoreProducts = useStore((state) => state.setProducts);

  const loadMessages = useCallback(async () => {
    const response = await fetch('/api/messages', { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error('Failed to load messages.');
    }

    const data = await response.json();
    setMessages(Array.isArray(data) ? data : []);
  }, []);

  const loadOrders = useCallback(async () => {
    const response = await fetch('/api/orders', { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error('Failed to load orders.');
    }

    const data = await response.json();
    const serverOrders = Array.isArray(data.orders) ? data.orders : [];
    setOrders(serverOrders);
    setOrdersError('');
    localStorage.setItem('shopOrders', JSON.stringify(serverOrders));
    localStorage.removeItem('orders');
  }, []);

  const handleLogout = useCallback(() => {
    clearAuth();
    fetch('/api/owners/logout', { method: 'POST' }).catch(() => undefined);
    router.push('/login');
  }, [router]);

  useEffect(() => {
    loadOrders().catch((error) => {
      console.error('Workspace orders load failed:', error);
      setOrders([]);
      setOrdersError(error instanceof Error ? error.message : 'Failed to load orders.');
      localStorage.removeItem('shopOrders');
      localStorage.removeItem('orders');
    });
    refreshProducts().catch((error) => {
      console.error('Workspace products load failed:', error);
    });

    loadMessages().catch((error) => {
      console.error('Workspace messages load failed:', error);
    });

    setLoading(false);
  }, [router, loadOrders, loadMessages, refreshProducts]);

  useEffect(() => {
    const syncState = () => {
      loadMessages().catch(() => undefined);
      loadOrders().catch((error) => {
        console.error('Workspace orders sync failed:', error);
        setOrders([]);
        setOrdersError(error instanceof Error ? error.message : 'Failed to load orders.');
        localStorage.removeItem('shopOrders');
        localStorage.removeItem('orders');
      });
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'shopMessages' || event.key === 'shopOrders') {
        syncState();
      }
    };

    const handleCustomUpdate = () => {
      syncState();
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('shopMessagesUpdated', handleCustomUpdate);
    window.addEventListener('shopOrdersUpdated', handleCustomUpdate);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('shopMessagesUpdated', handleCustomUpdate);
      window.removeEventListener('shopOrdersUpdated', handleCustomUpdate);
    };
  }, [loadMessages, loadOrders]);

  const saveProducts = async (newProducts: Product[]) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 90000);
    const currentById = new Map(products.map((product) => [product.id, product]));
    const nextById = new Map(newProducts.map((product) => [product.id, product]));
    const addedProducts = newProducts.filter((product) => !currentById.has(product.id));
    const removedProducts = products.filter((product) => !nextById.has(product.id));
    const changedProducts = newProducts.filter((product) => {
      const currentProduct = currentById.get(product.id);
      return currentProduct && JSON.stringify(currentProduct) !== JSON.stringify(product);
    });

    let response: Response;

    try {
      if (removedProducts.length === 1 && addedProducts.length === 0 && changedProducts.length === 0) {
        response = await fetch(`/api/products?id=${encodeURIComponent(removedProducts[0].id)}`, {
          method: 'DELETE',
          signal: controller.signal,
        });
      } else if (addedProducts.length === 1 && removedProducts.length === 0 && changedProducts.length === 0) {
        response = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(addedProducts[0]),
          signal: controller.signal,
        });
      } else if (changedProducts.length === 1 && addedProducts.length === 0 && removedProducts.length === 0) {
        response = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(changedProducts[0]),
          signal: controller.signal,
        });
      } else {
        response = await fetch('/api/products', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products: newProducts }),
          signal: controller.signal,
        });
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Saving took too long. Please use smaller photos or skip video, then try again.');
      }

      throw error;
    } finally {
      window.clearTimeout(timeoutId);
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Failed to save products. Server returned ${response.status}.`);
    }

    if (Array.isArray(data.products)) {
      setStoreProducts(data.products);
      return data.products;
    }

    if (data.product?.id) {
      const savedProducts = newProducts.map((product) => (product.id === data.product.id ? data.product : product));
      setStoreProducts(savedProducts);
      return savedProducts;
    }

    setStoreProducts(newProducts);
    return newProducts;
  };

  const saveOrders = (newOrders: Order[]) => {
    setOrders(newOrders);
    localStorage.setItem('shopOrders', JSON.stringify(newOrders));
  };

  const readApiError = async (response: Response, fallback: string) => {
    const data = await response.json().catch(() => null);
    return data?.error || data?.message || fallback;
  };

  const updateOrderStatus = async (orderId: string, status: 'new' | 'finished') => {
    const response = await fetch('/api/orders', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, status }),
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, 'Failed to update order.'));
    }

    const data = await response.json().catch(() => ({}));
    const nextOrders = Array.isArray(data.orders) ? data.orders : orders.map((order) =>
      order.id === orderId ? { ...order, status, isNew: status === 'new' } : order
    );
    setOrders(nextOrders);
    localStorage.setItem('shopOrders', JSON.stringify(nextOrders));
  };

  const deleteOrder = async (orderId: string) => {
    if (!window.confirm('Delete this order permanently?')) {
      return;
    }

    const response = await fetch('/api/orders', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, 'Failed to delete order.'));
    }

    const data = await response.json().catch(() => ({}));
    const nextOrders = Array.isArray(data.orders) ? data.orders : orders.filter((order) => order.id !== orderId);
    setOrders(nextOrders);
    localStorage.setItem('shopOrders', JSON.stringify(nextOrders));
  };

  const clearOrderHistory = async () => {
    if (!window.confirm('Clear all order history permanently?')) {
      return;
    }

    const response = await fetch('/api/orders', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clearAll: true }),
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, 'Failed to clear order history.'));
    }

    setOrders([]);
    localStorage.removeItem('shopOrders');
    localStorage.removeItem('orders');
    window.dispatchEvent(new Event('shopOrdersUpdated'));
  };

  const retryPendingShipmozo = async () => {
    const response = await fetch('/api/shipmozo/retry-pending', { method: 'POST', credentials: 'same-origin' });

    if (!response.ok) {
      throw new Error(await readApiError(response, 'Failed to retry Shipmozo orders.'));
    }

    const result = await response.json();
    await loadOrders();
    showToast(`Shipmozo retry complete. Success: ${result.successful}, Failed: ${result.failed}`);
  };

  const showToast = (message: string) => {
    alert(message);
  };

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

  const markMessageHandled = async (messageId: string) => {
    const response = await fetch('/api/messages/mark-handled', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId }),
    });

    if (!response.ok) {
      throw new Error('Failed to mark message handled.');
    }

    await loadMessages();
  };

  const deleteMessage = async (messageId: string) => {
    if (!window.confirm('Are you sure you want to delete this message?')) {
      return;
    }

    const response = await fetch(`/api/messages?id=${encodeURIComponent(messageId)}`, { method: 'DELETE', credentials: 'same-origin' });
    if (!response.ok) {
      throw new Error('Failed to delete message.');
    }

    await loadMessages();
    showToast('Message deleted.');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-background text-brand-primary">
        <p className="text-lg font-semibold">Checking owner access…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-md sticky top-0 z-40">
        <div className="container mx-auto px-8 py-6 flex justify-between items-center">
          <div>
            <h1 className="text-5xl font-orbitron font-bold text-brand-primary tracking-wide">RISHABH WORKSPACE</h1>
            <p className="text-base text-gray-500 mt-2">Owner Dashboard & Management Portal</p>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-500 hover:bg-red-600 text-white px-8 py-3 rounded-lg font-semibold text-lg transition duration-200 shadow-md"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="container mx-auto px-8 py-12">
        {/* Tab Navigation */}
        <div className="flex gap-6 mb-10 border-b border-gray-300">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-8 py-4 font-bold text-lg transition duration-200 border-b-4 ${
              activeTab === 'products'
                ? 'border-brand-accent text-brand-accent'
                : 'border-transparent text-gray-600 hover:text-brand-primary'
            }`}
          >
            📦 Products Management
          </button>
          <button
            onClick={() => setActiveTab('messages')}
            className={`px-8 py-4 font-bold text-lg transition duration-200 border-b-4 ${
              activeTab === 'messages'
                ? 'border-brand-accent text-brand-accent'
                : 'border-transparent text-gray-600 hover:text-brand-primary'
            }`}
          >
            💬 Messages ({messages.filter(m => m.status !== 'handled').length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-8 py-4 font-bold text-lg transition duration-200 border-b-4 ${
              activeTab === 'orders'
                ? 'border-brand-accent text-brand-accent'
                : 'border-transparent text-gray-600 hover:text-brand-primary'
            }`}
          >
            🛒 Orders ({orders.length})
          </button>
        </div>

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div className="bg-white rounded-lg shadow-lg p-10">
            <h2 className="text-4xl font-bold text-brand-primary mb-8">Product Management</h2>
            <OwnerArea
              products={products}
              setProducts={saveProducts}
              orders={orders}
              setOrders={saveOrders}
              showToast={showToast}
            />
          </div>
        )}

        {/* Messages Tab */}
        {activeTab === 'messages' && (
          <div className="bg-white rounded-lg shadow-lg p-10">
            <h2 className="text-4xl font-bold text-brand-primary mb-8">Customer Messages</h2>
            {messages.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-gray-500 text-2xl">No messages yet</p>
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((msg) => (
                  <div
                    key={msg.id || msg.date}
                    className={`p-8 rounded-lg border-l-4 transition duration-200 ${
                      msg.status === 'handled'
                        ? 'bg-green-50 border-green-400'
                        : 'bg-yellow-50 border-yellow-400'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <p className="font-bold text-2xl">{msg.name}</p>
                          <span className={`px-4 py-2 rounded-full text-sm font-bold ${
                            msg.status === 'handled'
                              ? 'bg-green-200 text-green-800'
                              : 'bg-yellow-200 text-yellow-800'
                          }`}>
                            {msg.status === 'handled' ? '✓ Handled' : '● New'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-base">
                          <p><strong className="text-gray-700">Email:</strong> {msg.email || 'N/A'}</p>
                          <p><strong className="text-gray-700">Phone:</strong> {msg.phone || 'N/A'}</p>
                          <p><strong className="text-gray-700">Order No:</strong> {msg.orderNo || 'N/A'}</p>
                          <p><strong className="text-gray-700">Date:</strong> {new Date(msg.date).toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => markMessageHandled(msg.id).catch(() => showToast('Failed to mark message handled.'))}
                          className="bg-brand-accent hover:bg-red-700 text-white px-6 py-3 rounded-lg text-base font-bold transition duration-200"
                        >
                          Mark Handled
                        </button>
                        <button
                          onClick={() => deleteMessage(msg.id).catch(() => showToast('Failed to delete message.'))}
                          className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-3 rounded-lg text-base font-bold transition duration-200"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <div className="mt-6 bg-white rounded p-6">
                      <p className="text-gray-700 whitespace-pre-wrap text-base leading-relaxed">{msg.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-lg shadow-lg p-10">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-4xl font-bold text-brand-primary">Orders</h2>
              <button
                type="button"
                onClick={() => loadOrders().catch(() => showToast('Failed to refresh orders.'))}
                className="rounded-lg bg-brand-accent px-6 py-3 text-base font-bold text-white transition duration-200 hover:bg-red-700"
              >
                Refresh Orders
              </button>
              <button
                type="button"
                onClick={() => retryPendingShipmozo().catch((error) => showToast(error instanceof Error ? error.message : 'Failed to retry Shipmozo orders.'))}
                className="rounded-lg bg-brand-primary px-6 py-3 text-base font-bold text-white transition duration-200 hover:bg-gray-800"
              >
                Retry Shipmozo Pending
              </button>
              <button
                type="button"
                onClick={() => clearOrderHistory().then(() => showToast('Order history cleared.')).catch((error) => showToast(error instanceof Error ? error.message : 'Failed to clear order history.'))}
                className="rounded-lg bg-red-600 px-6 py-3 text-base font-bold text-white transition duration-200 hover:bg-red-700"
              >
                Clear Order History
              </button>
            </div>
            {orders.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-gray-500 text-2xl">{ordersError ? `Could not load orders: ${ordersError}` : 'No orders yet'}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-base">
                  <thead className="bg-gray-100 border-b-2 border-gray-300">
                    <tr>
                      <th className="px-8 py-4 text-left font-bold text-lg">Order ID</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Customer</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Email</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Packing Details</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Total</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Status</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Date</th>
                      <th className="px-8 py-4 text-left font-bold text-lg">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id} className="border-b hover:bg-gray-50 transition">
                        <td className="px-8 py-5 font-bold text-brand-accent text-base">{order.id.substring(0, 8)}</td>
                        <td className="px-8 py-5 text-base">{order.customerName}</td>
                        <td className="px-8 py-5 text-base">{order.customerEmail}</td>
                        <td className="px-8 py-5 text-base">
                          <div className="space-y-3">
                            {order.items.map((item: any, index) => {
                              const imageUrl = orderItemImage(item);
                              const details = orderItemDetails(item);
                              return (
                                <div key={`${order.id}-${item.id || index}-${item.selectedSize || ''}`} className="flex min-w-[340px] items-center gap-4 rounded-lg border border-gray-200 bg-white p-3">
                                  {imageUrl ? (
                                    <img src={imageUrl} alt={details.name} className="h-20 w-14 rounded-md object-cover" />
                                  ) : (
                                    <div className="flex h-20 w-14 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-500">No image</div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-bold text-gray-950">{details.name}</p>
                                    <p className="text-sm text-gray-500">SKU: {details.sku}</p>
                                    {(details.category || details.color || details.material) && (
                                      <p className="text-sm text-gray-500">{[details.category, details.color, details.material].filter(Boolean).join(' / ')}</p>
                                    )}
                                    <p className="text-base text-gray-700">
                                      Size: {details.size} | Qty: {details.quantity} | Rs. {details.price.toFixed(2)}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-8 py-5 font-bold text-base">₹{order.total.toFixed(2)}</td>
                        <td className="px-8 py-5 text-base">
                          <div className="flex flex-wrap gap-2">
                            <span className={`rounded-full px-4 py-2 text-sm font-bold ${order.status === 'finished' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                              {order.status === 'finished' ? 'Finished' : 'New'}
                            </span>
                            {(order.lifecycleStatus || 'placed') !== 'placed' && (
                              <span className={`rounded-full px-4 py-2 text-sm font-bold ${
                                order.lifecycleStatus === 'cancelled'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}>
                                {order.lifecycleStatus === 'cancelled' ? 'Cancelled' : 'Return requested'}
                              </span>
                            )}
                            {(order.cancellation as any)?.stockRestore?.status === 'failed' && (
                              <span className="rounded-full bg-red-100 px-4 py-2 text-sm font-bold text-red-700">
                                Stock restore failed
                              </span>
                            )}
                            {(order.cancellation as any)?.error && (
                              <span className="rounded-full bg-red-100 px-4 py-2 text-sm font-bold text-red-700">
                                Shipmozo cancel failed
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-8 py-5 text-gray-600 text-base">{new Date(order.date).toLocaleDateString()}</td>
                        <td className="px-8 py-5">
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={(order.lifecycleStatus || 'placed') !== 'placed'}
                              onClick={() => updateOrderStatus(order.id, order.status === 'finished' ? 'new' : 'finished').catch((error) => showToast(error instanceof Error ? error.message : 'Failed to update order.'))}
                              className={`rounded-lg px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-gray-400 ${order.status === 'finished' ? 'bg-gray-600 hover:bg-gray-700' : 'bg-green-600 hover:bg-green-700'}`}
                            >
                              {order.lifecycleStatus === 'cancelled' ? 'Cancelled' : order.status === 'finished' ? 'Reopen' : 'Finish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteOrder(order.id).catch((error) => showToast(error instanceof Error ? error.message : 'Failed to delete order.'))}
                              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
