"use client";
import { useState } from 'react';

interface ContactProps {
  showToast: (message: string, isError?: boolean) => void;
}

export default function Contact({ showToast }: ContactProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('');
    if (!name || !message || (!email && !phone)) {
      setStatus('Please fill in your name, message, and either email or phone.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, orderNo, message })
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to send message.');
      }

      showToast(data.message || 'Message sent successfully!');
      window.dispatchEvent(new Event('shopMessagesUpdated'));
      setName('');
      setEmail('');
      setPhone('');
      setOrderNo('');
      setMessage('');
      setStatus('Message sent successfully.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Something went wrong.', true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-20 bg-brand-light">
      <div className="container mx-auto px-6">
        <div className="text-center mb-12 fade-in">
          <h2 className="text-4xl font-heading text-brand-primary uppercase">Get in Touch</h2>
          <p className="text-brand-secondary mt-2">We'd love to hear from you. Contact us for any queries.</p>
        </div>
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="fade-in">
            <h3 className="text-2xl font-semibold mb-4 font-heading uppercase">Contact Information</h3>
            <p className="text-brand-secondary mb-2"><strong>Address:</strong> RISHABH The family shop, New BVVS Complex, opp athani kalyan mantap 1st floor vidyagiri BAGALKOT 587102</p>
            <p className="text-brand-secondary mb-2"><strong>Email:</strong> rishabhthefamilyshop2010@gmail.com</p>
            <p className="text-brand-secondary"><strong>Phone:</strong> +91 8310016186, +91 9538585839</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4 fade-in relative" style={{ transitionDelay: '200ms' }}>
            <div>
              <input
                type="text"
                id="contact-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                required
                className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              />
            </div>
            <div>
              <input
                type="email"
                id="contact-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your Email"
                className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              />
            </div>
            <div>
              <input
                type="tel"
                id="contact-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Your Phone Number"
                className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              />
            </div>
            <div>
              <input
                type="text"
                id="contact-order-no"
                value={orderNo}
                onChange={(e) => setOrderNo(e.target.value)}
                placeholder="Order Number (if applicable)"
                className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              />
            </div>
            <div>
              <textarea
                id="contact-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                placeholder="Your Message"
                required
                className="w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent"
              ></textarea>
            </div>
            <div className="sticky bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-200 py-4">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#c53030] text-white font-semibold py-3 px-8 rounded-lg hover:bg-red-800 transition duration-300 uppercase disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
              {status && <div className="mt-3 text-center text-red-600">{status}</div>}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
