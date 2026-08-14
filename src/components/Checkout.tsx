"use client";
import { useState } from 'react';
import Script from 'next/script';
import { useStore } from './store/useStore';
import { getStockForSize } from './productStock';
import { cleanCheckoutString, validateCheckoutContactAndAddress } from '../../lib/checkout-validation';

interface CheckoutProps {
  orders: any[];
  setOrders: (orders: any[]) => void;
  onClose: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayPaymentResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  notes: Record<string, string>;
  theme: {
    color: string;
  };
  handler: (response: RazorpayPaymentResponse) => void;
  modal: {
    ondismiss: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', callback: (response: RazorpayFailureResponse) => void) => void;
}

export default function Checkout({ orders, setOrders, onClose, showToast }: CheckoutProps) {
  const { cart, products, setCartOpen, clearCart, setProducts } = useStore();
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const isRazorpayConfigured = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);
  const [paymentMethod, setPaymentMethod] = useState<'prepaid' | 'cod'>(isRazorpayConfigured ? 'prepaid' : 'cod');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRazorpayReady, setIsRazorpayReady] = useState(false);
  const [razorpayLoadFailed, setRazorpayLoadFailed] = useState(false);
  const [checkoutOtp, setCheckoutOtp] = useState('');
  const [checkoutChallengeToken, setCheckoutChallengeToken] = useState('');
  const [checkoutVerificationToken, setCheckoutVerificationToken] = useState('');
  const [verifiedContactKey, setVerifiedContactKey] = useState('');
  const [isSendingCheckoutOtp, setIsSendingCheckoutOtp] = useState(false);
  const [isVerifyingCheckoutOtp, setIsVerifyingCheckoutOtp] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const contactKey = `${customerEmail.trim().toLowerCase()}::${customerPhone.trim()}`;
  const isCheckoutContactVerified = Boolean(checkoutVerificationToken && verifiedContactKey === contactKey);
  const checkoutDetails = () => validateCheckoutContactAndAddress({
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress: {
      line1: addressLine1,
      line2: addressLine2,
      city,
      state,
      pincode,
      country: 'India',
    },
  });

  const getAddressNotes = () => {
    const details = checkoutDetails();
    if (details.valid) {
      return details.normalized.address;
    }

    return [addressLine1, addressLine2, city, state, pincode, 'India'].map(cleanCheckoutString).filter(Boolean).join(', ');
  };

  const validateCheckout = () => {
    setSubmitError('');
    const details = checkoutDetails();
    if (!details.valid) {
      setSubmitError(details.message);
      showToast(details.message, true);
      return false;
    }

    if (cart.length === 0) {
      setSubmitError('Your cart is empty.');
      showToast('Your cart is empty.', true);
      return false;
    }

    if (!isCheckoutContactVerified) {
      setSubmitError('Please verify your checkout email before placing the order.');
      showToast('Please verify your checkout email before placing the order.', true);
      return false;
    }

    for (const item of cart) {
      const currentProduct = products.find((product) => product.id === item.id);
      const stock = currentProduct
        ? getStockForSize(currentProduct, item.selectedSize)
        : getStockForSize(item, item.selectedSize);

      if (stock <= 0) {
        setSubmitError(`${item.name} is out of stock.`);
        showToast(`${item.name} is out of stock.`, true);
        return false;
      }

      if (item.quantity > stock) {
        setSubmitError(`Only ${stock} item(s) available for ${item.name}.`);
        showToast(`Only ${stock} item(s) available for ${item.name}.`, true);
        return false;
      }
    }

    if (paymentMethod === 'prepaid' && Math.round(total * 100) < 100) {
      setSubmitError('Order total must be at least Rs. 1.00 for online payment.');
      showToast('Order total must be at least Rs. 1.00 for online payment.', true);
      return false;
    }

    if (paymentMethod === 'prepaid' && !isRazorpayConfigured) {
      setSubmitError('Online payment is not configured. Please choose Cash on Delivery.');
      showToast('Online payment is not configured. Please choose Cash on Delivery.', true);
      return false;
    }

    if (paymentMethod === 'prepaid' && razorpayLoadFailed) {
      setSubmitError('Online payment could not load. Please refresh or choose Cash on Delivery.');
      showToast('Online payment could not load. Please refresh or choose Cash on Delivery.', true);
      return false;
    }

    if (paymentMethod === 'prepaid' && !isRazorpayReady) {
      setSubmitError('Online payment is still loading. Please try again in a moment.');
      showToast('Online payment is still loading. Please try again in a moment.', true);
      return false;
    }

    return true;
  };

  const buildOrderData = (payment?: RazorpayPaymentResponse) => {
    const details = checkoutDetails();
    if (!details.valid) {
      throw new Error(details.message);
    }

    return {
      customerName: details.normalized.customerName,
      customerEmail: details.normalized.customerEmail,
      customerPhone: details.normalized.customerPhone,
      address: details.normalized.address,
      shippingAddress: {
        ...details.normalized.shippingAddress,
      },
      paymentMethod,
      checkoutVerificationToken,
      payment: payment ? {
        provider: 'razorpay',
        status: 'paid',
        razorpayPaymentId: payment.razorpay_payment_id,
        razorpayOrderId: payment.razorpay_order_id,
      } : undefined,
      items: cart,
      total
    };
  };

  const finishPlacedOrder = (data: any, orderData: ReturnType<typeof buildOrderData>) => {
    const savedOrder = data?.order && typeof data.order === 'object' ? data.order : null;
    const orderId = (data && typeof data.orderId === 'string') ? data.orderId : `order_${Date.now()}`;
    const newOrder = savedOrder || {
      id: orderId,
      date: new Date().toISOString(),
      shipment: data?.shipment,
      ...orderData,
      isNew: true,
      status: 'new',
      lifecycleStatus: 'placed',
    };
    const updatedOrders = [...orders, newOrder];
    setOrders(updatedOrders);
    if (Array.isArray(data?.products)) {
      setProducts(data.products);
      window.dispatchEvent(new CustomEvent('shopProductsUpdated', { detail: { products: data.products } }));
    }
    localStorage.setItem('shopOrders', JSON.stringify(updatedOrders));
    window.dispatchEvent(new Event('shopOrdersUpdated'));

    clearCart();
    setCartOpen(false);
    const successMessage = `Order placed successfully! Order #${orderId}`;
    showToast(successMessage);
    sessionStorage.setItem('shopCheckoutSuccess', successMessage);
    window.setTimeout(() => {
      onClose();
      window.setTimeout(() => {
        if (window.location.pathname !== '/') {
          window.location.assign('/');
        }
      }, 100);
    }, 300);
  };

  const createShopOrder = async () => {
    const orderData = buildOrderData();
    const response = await fetch('/api/order', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || errorData?.message || 'Failed to place order.');
    }

    const data = await response.json();
    finishPlacedOrder(data, orderData);
  };

  const placePaidOrder = async (payment: RazorpayPaymentResponse) => {
    const orderData = buildOrderData(payment);
    const response = await fetch('/api/verify-payment', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payment,
        order: orderData,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || 'Payment verified, but order placement failed.');
    }

    const data = await response.json();
    finishPlacedOrder(data, orderData);
  };

  const sendCheckoutOtp = async () => {
    const details = checkoutDetails();
    if (!details.valid) {
      showToast(details.message, true);
      return;
    }

    setIsSendingCheckoutOtp(true);
    try {
      const response = await fetch('/api/checkout-verification/send', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: details.normalized.customerEmail,
          phone: details.normalized.customerPhone,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Could not send verification code.');
      }

      setCheckoutChallengeToken(data.challengeToken || '');
      setCheckoutVerificationToken('');
      setVerifiedContactKey('');
      setCheckoutOtp('');
      showToast('Verification code sent to your Gmail.');
    } catch (error) {
      showToast(`Error: ${error instanceof Error ? error.message : 'Could not send verification code.'}`, true);
    } finally {
      setIsSendingCheckoutOtp(false);
    }
  };

  const verifyCheckoutOtp = async () => {
    if (!checkoutChallengeToken) {
      showToast('Please send a verification code first.', true);
      return;
    }

    setIsVerifyingCheckoutOtp(true);
    try {
      const response = await fetch('/api/checkout-verification/verify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: checkoutChallengeToken,
          otp: checkoutOtp,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || 'Invalid verification code.');
      }

      setCheckoutVerificationToken(data.verificationToken || '');
      setVerifiedContactKey(contactKey);
      showToast('Checkout email verified.');
    } catch (error) {
      showToast(`Error: ${error instanceof Error ? error.message : 'Invalid verification code.'}`, true);
    } finally {
      setIsVerifyingCheckoutOtp(false);
    }
  };

  const payWithRazorpay = async () => {
    const key = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const orderData = buildOrderData();

    if (!key) {
      throw new Error('Razorpay key is not configured.');
    }

    if (!window.Razorpay) {
      throw new Error('Razorpay checkout is still loading. Please try again.');
    }

    const amount = Math.round(total * 100);
    const response = await fetch('/api/create-order', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
        order: orderData,
      }),
    });

    const razorpayOrder = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(razorpayOrder?.error || 'Unable to start Razorpay checkout.');
    }

    await new Promise<void>((resolve, reject) => {
      const checkout = new window.Razorpay!({
        key,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        name: 'Rishabh Shop',
        description: 'Order payment',
        order_id: razorpayOrder.order_id,
        prefill: {
          name: orderData.customerName,
          email: orderData.customerEmail,
          contact: orderData.customerPhone,
        },
        notes: {
          address: getAddressNotes(),
        },
        theme: {
          color: '#c53030',
        },
        handler: async (payment) => {
          try {
            await placePaidOrder(payment);
            resolve();
          } catch (error) {
            reject(error);
          }
        },
        modal: {
          ondismiss: () => reject(new Error('Payment cancelled.')),
        },
      });

      checkout.on('payment.failed', (response) => {
        reject(new Error(response.error?.description || response.error?.reason || 'Payment failed.'));
      });

      checkout.open();
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    if (!validateCheckout()) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (paymentMethod === 'prepaid') {
        await payWithRazorpay();
      } else {
        await createShopOrder();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong.';
      setSubmitError(message);
      showToast(`Error: ${message}`, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 z-[60] flex items-center justify-center p-3 sm:p-4">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => {
          setIsRazorpayReady(Boolean(window.Razorpay));
          setRazorpayLoadFailed(false);
        }}
        onReady={() => {
          setIsRazorpayReady(Boolean(window.Razorpay));
          setRazorpayLoadFailed(false);
        }}
        onError={() => {
          setIsRazorpayReady(false);
          setRazorpayLoadFailed(true);
        }}
      />
      <div className="bg-white rounded-lg shadow-xl p-5 sm:p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-2xl text-gray-500 hover:text-gray-800">&times;</button>
        <h2 className="text-2xl font-heading mb-6 text-center uppercase">Checkout</h2>
        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-brand-secondary">Full Name</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
              autoComplete="name"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">Email</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value.trim().toLowerCase())}
              required
              placeholder="yourname@gmail.com"
              autoComplete="email"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">Mobile Number</label>
            <input
              type="tel"
              inputMode="numeric"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              required
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              autoComplete="tel"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div className="md:col-span-2 rounded-md border border-gray-200 bg-gray-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="block text-sm font-medium text-brand-secondary">Email Verification Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={checkoutOtp}
                  onChange={(e) => setCheckoutOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  placeholder="6 digit code"
                  className="mt-1 block w-full p-2 border rounded-md"
                />
              </div>
              <button
                type="button"
                onClick={sendCheckoutOtp}
                disabled={isSendingCheckoutOtp || isCheckoutContactVerified}
                className="rounded-md border border-[#c53030] bg-white px-4 py-2 text-sm font-bold text-[#c53030] hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSendingCheckoutOtp ? 'Sending...' : isCheckoutContactVerified ? 'Code Sent' : 'Send Code'}
              </button>
              <button
                type="button"
                onClick={verifyCheckoutOtp}
                disabled={isVerifyingCheckoutOtp || checkoutOtp.length !== 6 || isCheckoutContactVerified}
                className="rounded-md bg-[#c53030] px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isVerifyingCheckoutOtp ? 'Checking...' : isCheckoutContactVerified ? 'Verified' : 'Verify'}
              </button>
            </div>
            <p className={`mt-2 text-xs font-semibold ${isCheckoutContactVerified ? 'text-green-700' : 'text-gray-600'}`}>
              {isCheckoutContactVerified
                ? 'Email verified for this checkout contact.'
                : 'We send a code to your Gmail. Your mobile number must match this checkout before order placement.'}
            </p>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-brand-secondary">House / Street Address</label>
            <input
              type="text"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              required
              minLength={12}
              autoComplete="address-line1"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-brand-secondary">Apartment / Landmark</label>
            <input
              type="text"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              autoComplete="address-line2"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
              autoComplete="address-level2"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">State</label>
            <input
              type="text"
              value={state}
              onChange={(e) => setState(e.target.value)}
              required
              autoComplete="address-level1"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">Pincode</label>
            <input
              type="text"
              inputMode="numeric"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              autoComplete="postal-code"
              className="mt-1 block w-full p-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-brand-secondary">Payment Type</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'prepaid' | 'cod')}
              className="mt-1 block w-full p-2 border rounded-md"
            >
              <option value="prepaid" disabled={!isRazorpayConfigured}>
                Pay & Place Order{isRazorpayConfigured ? '' : ' (unavailable)'}
              </option>
              <option value="cod">Cash on Delivery</option>
            </select>
          </div>
          {submitError && (
            <div className="md:col-span-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {submitError}
            </div>
          )}
          <button
            type="submit"
            disabled={isSubmitting || !isCheckoutContactVerified || (paymentMethod === 'prepaid' && isRazorpayConfigured && !isRazorpayReady)}
            className="md:col-span-2 w-full bg-[#c53030] text-white font-bold py-3 rounded-lg hover:bg-red-700 uppercase disabled:bg-[#c53030] disabled:opacity-80 disabled:cursor-not-allowed"
          >
            {isSubmitting
              ? 'Processing...'
              : !isCheckoutContactVerified
                ? 'Verify Email to Continue'
              : paymentMethod === 'prepaid' && isRazorpayConfigured && !isRazorpayReady
                ? 'Loading Payment...'
                : paymentMethod === 'prepaid'
                  ? 'Pay & Place Order'
                  : 'Place COD Order'}
          </button>
        </form>
      </div>
    </div>
  );
}
