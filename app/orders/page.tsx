"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Package, RotateCcw, Search, Star, XCircle } from 'lucide-react';
import Header from '../../src/components/Header';
import { getSizeLabel } from '../../src/components/productSizing';

interface CustomerOrder {
  id: string;
  date: string;
  customerEmail: string;
  customerPhone?: string;
  paymentMethod?: 'prepaid' | 'cod';
  payment?: unknown;
  shipment?: unknown;
  lifecycleStatus?: 'placed' | 'cancelled' | 'return_requested' | 'returned';
  cancellation?: { status?: string; error?: string; reason?: string };
  returnRequest?: { status?: string; error?: string; reason?: string };
  refund?: { status?: string; error?: string };
  items: { id?: string; name?: string; quantity?: number; price?: number; selectedSize?: string; category?: string }[];
  total: number;
  status?: string;
  finishedAt?: string;
}

interface ReviewFormState {
  rating: number;
  experience: string;
}

const RETURN_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

function formatDate(value?: string) {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function isReturnAvailable(order: CustomerOrder) {
  if (order.status !== 'finished' || !order.finishedAt || order.lifecycleStatus === 'cancelled') {
    return false;
  }

  const deliveredAt = new Date(order.finishedAt);
  return !Number.isNaN(deliveredAt.getTime()) && Date.now() - deliveredAt.getTime() <= RETURN_WINDOW_MS;
}

function getReturnDeadline(order: CustomerOrder) {
  if (!order.finishedAt) {
    return null;
  }

  const deliveredAt = new Date(order.finishedAt);
  if (Number.isNaN(deliveredAt.getTime())) {
    return null;
  }

  return new Date(deliveredAt.getTime() + RETURN_WINDOW_MS);
}

export default function OrdersPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [reasonByOrder, setReasonByOrder] = useState<Record<string, string>>({});
  const [reviewForms, setReviewForms] = useState<Record<string, ReviewFormState>>({});
  const [reviewedItems, setReviewedItems] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [workingOrderId, setWorkingOrderId] = useState<string | null>(null);
  const [workingReviewKey, setWorkingReviewKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const hasSearched = useMemo(() => Boolean(email.trim() || phone.trim()), [email, phone]);

  const showMessage = (text: string, isError = false) => {
    setMessage({ text, isError });
    window.setTimeout(() => setMessage(null), 4000);
  };

  const reviewKey = (orderId: string, productId: string | undefined, index: number) => `${orderId}-${productId || index}`;

  const updateReviewForm = (key: string, values: Partial<ReviewFormState>) => {
    setReviewForms((current) => ({
      ...current,
      [key]: {
        rating: current[key]?.rating || 0,
        experience: current[key]?.experience || '',
        ...values,
      },
    }));
  };

  const loadOrders = async (event?: React.FormEvent) => {
    event?.preventDefault();

    if (!email.trim() && !phone.trim()) {
      showMessage('Enter your checkout email or mobile number.', true);
      return;
    }

    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (email.trim()) params.set('email', email.trim());
      if (phone.trim()) params.set('phone', phone.trim());

      const response = await fetch(`/api/customer-orders?${params.toString()}`, { cache: 'no-store' });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Failed to load orders.');
      }

      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Failed to load orders.', true);
    } finally {
      setIsLoading(false);
    }
  };

  const submitAction = async (order: CustomerOrder, action: 'cancel' | 'return') => {
    const reason = reasonByOrder[order.id]?.trim() || (action === 'cancel' ? 'Customer cancelled before delivery' : 'Customer requested return');
    setWorkingOrderId(order.id);

    try {
      const response = await fetch('/api/customer-orders/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          action,
          reason,
          email: email.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Request failed.');
      }

      setOrders((current) => current.map((item) => item.id === order.id ? data.order : item));
      if (Array.isArray(data.products)) {
        window.dispatchEvent(new CustomEvent('shopProductsUpdated', { detail: { products: data.products } }));
      } else if (action === 'cancel') {
        window.dispatchEvent(new Event('shopProductsUpdated'));
      }
      window.dispatchEvent(new Event('shopOrdersUpdated'));
      showMessage(action === 'cancel' ? 'Cancellation requested successfully.' : 'Return requested successfully.');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Request failed.', true);
    } finally {
      setWorkingOrderId(null);
    }
  };

  const submitReview = async (order: CustomerOrder, item: CustomerOrder['items'][number], index: number) => {
    const key = reviewKey(order.id, item.id, index);
    const form = reviewForms[key] || { rating: 0, experience: '' };

    if (!item.id) {
      showMessage('This product cannot be reviewed from order history.', true);
      return;
    }

    if (!form.rating) {
      showMessage('Choose a star rating first.', true);
      return;
    }

    if (form.experience.trim().length < 10) {
      showMessage('Write a little more about your experience.', true);
      return;
    }

    setWorkingReviewKey(key);

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          productId: item.id,
          rating: form.rating,
          experience: form.experience,
          email: email.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Failed to submit review.');
      }

      setReviewedItems((current) => ({ ...current, [key]: true }));
      showMessage('Review submitted. Thank you for sharing your experience.');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Failed to submit review.', true);
    } finally {
      setWorkingReviewKey(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f7fafc] text-[#1a202c]">
      <Header />

      <section className="border-b border-gray-200 bg-white">
        <div className="container mx-auto px-6 py-10">
          <Link href="/" className="text-sm font-semibold text-[#c53030] hover:text-red-700">
            Back to shop
          </Link>
          <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="font-heading text-4xl font-bold uppercase">Order History</h1>
              <p className="mt-2 max-w-2xl text-sm text-gray-600">
                View orders using the email or mobile number used at checkout. Cancel before delivery or request a return within 3 days after delivery.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-8">
        <form onSubmit={loadOrders} className="grid gap-4 bg-white p-5 shadow-sm md:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="block text-sm font-semibold text-gray-700">Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#c53030]"
              placeholder="name@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700">Mobile Number</label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#c53030]"
              placeholder="10 digit mobile"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex h-11 items-center justify-center gap-2 self-end rounded-md bg-[#c53030] px-5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Search size={18} />
            {isLoading ? 'Searching...' : 'Find Orders'}
          </button>
        </form>

        <div className="mt-8 space-y-5">
          {orders.length === 0 && hasSearched && !isLoading && (
            <div className="bg-white p-8 text-center text-gray-600 shadow-sm">
              No orders found for those details.
            </div>
          )}

          {orders.map((order) => {
            const lifecycleStatus = order.lifecycleStatus || 'placed';
            const canCancel = order.status !== 'finished' && lifecycleStatus === 'placed';
            const canReturn = isReturnAvailable(order) && order.lifecycleStatus !== 'return_requested' && order.lifecycleStatus !== 'returned';
            const deadline = getReturnDeadline(order);

            return (
              <article key={order.id} className="bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 border-b border-gray-200 pb-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="flex items-center gap-2 break-all text-sm font-semibold text-[#c53030]">
                      <Package size={18} />
                      Order #{order.id}
                    </div>
                    <h2 className="mt-2 font-heading text-2xl font-bold uppercase">₹{order.total}</h2>
                    <p className="text-sm text-gray-600">Placed: {formatDate(order.date)}</p>
                    <p className="text-sm text-gray-600">Delivery status: {order.status === 'finished' ? 'Delivered' : 'Not delivered yet'}</p>
                    {deadline && <p className="text-sm text-gray-600">Return deadline: {formatDate(deadline.toISOString())}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold uppercase text-gray-700">
                      {order.paymentMethod === 'cod' ? 'COD' : 'Prepaid'}
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold uppercase text-gray-700">
                      {lifecycleStatus}
                    </span>
                    {order.refund?.status && (
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold uppercase text-green-700">
                        Refund {order.refund.status}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 py-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                  <div className="space-y-3">
                    {order.items.map((item, index) => {
                      const key = reviewKey(order.id, item.id, index);
                      const form = reviewForms[key] || { rating: 0, experience: '' };
                      const canReview = Boolean(item.id) && lifecycleStatus !== 'cancelled';

                      return (
                        <div key={`${item.id || item.name}-${index}`} className="rounded-md border border-gray-200 p-3 text-sm">
                          <div className="flex justify-between gap-4">
                            <div>
                              <p className="font-semibold">{item.name || 'Product'}</p>
                              <p className="text-gray-600">Qty {item.quantity || 1}{item.selectedSize ? ` / ${getSizeLabel(item.category)} ${item.selectedSize}` : ''}</p>
                            </div>
                            <p className="font-semibold">₹{item.price || 0}</p>
                          </div>

                          <div className="mt-4 border-t border-gray-100 pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <p className="font-semibold text-gray-800">Review this product</p>
                              {reviewedItems[key] && <span className="text-xs font-semibold text-green-700">Submitted</span>}
                            </div>
                            <div className="mt-2 flex gap-1" aria-label="Star rating">
                              {[1, 2, 3, 4, 5].map((rating) => (
                                <button
                                  key={rating}
                                  type="button"
                                  disabled={!canReview || workingReviewKey === key}
                                  onClick={() => updateReviewForm(key, { rating })}
                                  className="rounded p-1 text-amber-500 disabled:cursor-not-allowed disabled:text-gray-300"
                                  aria-label={`${rating} star${rating === 1 ? '' : 's'}`}
                                >
                                  <Star size={20} fill={rating <= form.rating ? 'currentColor' : 'none'} />
                                </button>
                              ))}
                            </div>
                            <textarea
                              value={form.experience}
                              disabled={!canReview || workingReviewKey === key}
                              onChange={(event) => updateReviewForm(key, { experience: event.target.value })}
                              className="mt-2 min-h-20 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#c53030] disabled:bg-gray-100"
                              placeholder="Write your experience with the product"
                              maxLength={800}
                            />
                            <button
                              type="button"
                              disabled={!canReview || workingReviewKey === key}
                              onClick={() => submitReview(order, item, index)}
                              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm font-bold text-gray-800 hover:border-[#c53030] hover:text-[#c53030] disabled:cursor-not-allowed disabled:text-gray-400"
                            >
                              <Star size={17} />
                              {workingReviewKey === key ? 'Submitting...' : reviewedItems[key] ? 'Update Review' : 'Submit Review'}
                            </button>
                            {!canReview && <p className="mt-2 text-xs text-gray-500">Reviews are available for purchased, active orders.</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-3">
                    <textarea
                      value={reasonByOrder[order.id] || ''}
                      onChange={(event) => setReasonByOrder((current) => ({ ...current, [order.id]: event.target.value }))}
                      className="min-h-24 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#c53030]"
                      placeholder="Reason for cancellation or return"
                    />
                    <button
                      type="button"
                      disabled={!canCancel || workingOrderId === order.id}
                      onClick={() => submitAction(order, 'cancel')}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#c53030] px-4 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-gray-400 disabled:text-white"
                    >
                      <XCircle size={18} />
                      Cancel Before Delivery
                    </button>
                    <button
                      type="button"
                      disabled={!canReturn || workingOrderId === order.id}
                      onClick={() => submitAction(order, 'return')}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#c53030] px-4 py-3 text-sm font-bold text-[#c53030] hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400"
                    >
                      <RotateCcw size={18} />
                      Return Order
                    </button>
                    {lifecycleStatus === 'cancelled' && (
                      <p className="text-xs text-gray-600">Cancellation recorded. We will confirm shipment and refund status shortly.</p>
                    )}
                    {lifecycleStatus === 'return_requested' && (
                      <p className="text-xs text-gray-600">Return request recorded. We will confirm pickup and refund status shortly.</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {message && (
        <div className={`fixed bottom-6 right-6 z-[80] rounded-md px-5 py-3 text-sm font-semibold text-white shadow-lg ${message.isError ? 'bg-red-600' : 'bg-green-700'}`}>
          {message.text}
        </div>
      )}
    </main>
  );
}
