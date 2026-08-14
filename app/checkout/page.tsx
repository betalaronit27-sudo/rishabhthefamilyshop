"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Checkout from '../../src/components/Checkout';
import { useStore } from '../../src/components/store/useStore';
import { useProducts } from '../../src/components/useProducts';

export default function CheckoutPage() {
  const router = useRouter();
  useProducts();
  const orders = useStore((state) => state.orders);
  const setOrders = useStore((state) => state.setOrders);
  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(null);

  const showToast = (message: string, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <main className="min-h-screen bg-brand-background text-brand-primary">
      <div className="container mx-auto px-6 py-10">
        <button
          type="button"
          onClick={() => router.replace('/')}
          className="mb-8 inline-flex items-center gap-2 rounded-full border border-[#c53030] bg-white px-5 py-3 text-sm font-semibold text-[#c53030] hover:bg-[#ffe5e5] transition"
        >
          ← Back to Shop
        </button>
        <Checkout orders={orders} setOrders={setOrders} onClose={() => router.replace('/')} showToast={showToast} />
        {toast && (
          <div className={`fixed bottom-6 right-6 z-[80] rounded-2xl px-5 py-3 text-sm font-semibold ${toast.isError ? 'bg-red-600 text-white' : 'bg-[#2f855a] text-white'}`}>
            {toast.message}
          </div>
        )}
      </div>
    </main>
  );
}
