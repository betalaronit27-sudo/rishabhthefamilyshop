"use client";
import { useStore } from './store/useStore';
import Image from 'next/image';
import { getSizeLabel } from './productSizing';

interface CartProps {
  onCheckout: () => void;
}

export default function Cart({ onCheckout }: CartProps) {
  const { cart, setCartOpen, removeFromCart, updateCartQuantity } = useStore();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleQuantityChange = (id: string, change: number) => {
    const item = cart.find((product) => product.id === id);
    if (!item) return;

    if (item.quantity === 1 && change < 0) {
      removeFromCart(id);
      return;
    }

    updateCartQuantity(id, change, item.selectedSize);
  };

  return (
    <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-50 flex justify-end" onClick={() => setCartOpen(false)}>
      <div className="bg-white w-full md:w-96 h-full shadow-2xl p-6 flex flex-col transform transition-transform duration-300" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-heading uppercase text-brand-primary">Your Cart</h2>
          <button type="button" onClick={() => setCartOpen(false)} className="text-3xl font-light text-gray-400 hover:text-brand-primary">&times;</button>
        </div>
        <div className="flex-grow overflow-y-auto -mr-6 pr-6 space-y-4">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full">
              <p className="text-brand-secondary text-center my-8">Your cart is empty.</p>
              <button
                onClick={() => setCartOpen(false)}
                className="bg-brand-primary text-white font-semibold py-2 px-6 rounded-lg hover:bg-gray-700 transition"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-4 border-b last:border-b-0">
                <div className="flex items-center gap-4">
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    width={80}
                    height={96}
                    className="w-20 h-24 object-cover rounded-md"
                    unoptimized
                    style={{ width: '80px', height: '96px' }}
                  />
                  <div>
                    <h4 className="font-semibold text-brand-primary">{item.name}</h4>
                    {item.selectedSize && <p className="text-xs text-gray-500">{getSizeLabel(item)}: {item.selectedSize}</p>}
                    <p className="text-sm text-brand-secondary">₹{item.price.toFixed(2)}</p>
                    <button type="button" onClick={() => removeFromCart(item.id)} className="text-xs text-red-500 hover:underline mt-1">Remove</button>
                  </div>
                </div>
                <div className="flex items-center gap-4 bg-gray-100 rounded-full px-3 py-1">
                  <button type="button" onClick={() => handleQuantityChange(item.id, -1)} className="text-lg font-bold" disabled={item.quantity === 1}>-</button>
                  <span className="font-semibold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => handleQuantityChange(item.id, 1)}
                    className="text-lg font-bold disabled:cursor-not-allowed disabled:text-gray-400"
                    disabled={typeof item.stock === 'number' && item.quantity >= item.stock}
                  >
                    +
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        {cart.length > 0 && (
          <div className="border-t pt-6 mt-4">
            <div className="flex justify-between items-center font-bold text-lg mb-4">
              <span>Subtotal</span>
              <span id="cart-total">₹{total.toFixed(2)}</span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full bg-[#c53030] text-white font-bold py-3 rounded-lg hover:bg-red-700 active:scale-95 transition uppercase tracking-wider"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
