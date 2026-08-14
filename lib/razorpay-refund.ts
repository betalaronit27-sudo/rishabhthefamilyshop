import 'server-only';
import Razorpay from 'razorpay';

interface RazorpayPaymentMeta {
  provider?: string;
  status?: string;
  razorpayPaymentId?: string;
}

function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    throw new Error('Razorpay credentials are not configured.');
  }

  return new Razorpay({ key_id, key_secret });
}

export async function refundRazorpayPayment(payment: unknown, amountInRupees: number) {
  const paymentMeta = payment as RazorpayPaymentMeta | undefined;

  if (!paymentMeta?.razorpayPaymentId) {
    return null;
  }

  const amount = Math.max(100, Math.round(amountInRupees * 100));
  const client = getRazorpayClient();

  return await client.payments.refund(paymentMeta.razorpayPaymentId, {
    amount,
    speed: 'normal',
  });
}
