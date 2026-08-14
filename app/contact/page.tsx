"use client";
import { useState } from 'react';
import Header from '../../src/components/Header';
import Footer from '../../src/components/Footer';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    orderNo: '',
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setSubmitted(false);
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    window.setTimeout(() => setToastMessage(''), 3500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.message.trim() || (!formData.email.trim() && !formData.phone.trim())) {
      showToast('Please enter your name, message, and either email or phone.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setSubmitted(true);
        showToast(data.message || 'Message sent successfully!', 'success');
        window.dispatchEvent(new Event('shopMessagesUpdated'));
        setFormData({ name: '', email: '', phone: '', orderNo: '', message: '' });
      } else {
        showToast(data.error || data.message || 'Failed to send message. Please try again.', 'error');
      }
    } catch (error) {
      showToast('Failed to send message. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="pt-24 pb-12">
        <div className="container mx-auto px-6 max-w-2xl">
          <div className="text-center mb-12">
            <h1 className="font-orbitron text-5xl font-bold text-brand-primary mb-4">Contact Us</h1>
            <p className="text-gray-600 text-lg">Get in touch with us</p>
          </div>

          {toastMessage && (
            <div className={`fixed right-6 top-6 z-50 rounded-xl px-5 py-3 shadow-xl text-white ${toastType === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
              {toastMessage}
            </div>
          )}

          {submitted && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-6">
              Thank you for your message! We'll get back to you soon.
            </div>
          )}

          <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-8 space-y-6">
              <div>
                <label htmlFor="name" className="block text-sm font-semibold text-brand-primary mb-2">Name</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-brand-primary mb-2">Email</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-semibold text-brand-primary mb-2">Phone</label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label htmlFor="orderNo" className="block text-sm font-semibold text-brand-primary mb-2">Order Number (if applicable)</label>
                <input
                  type="text"
                  id="orderNo"
                  name="orderNo"
                  value={formData.orderNo}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-brand-accent"
                />
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-semibold text-brand-primary mb-2">Message</label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  required
                  rows={5}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-brand-accent"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#c53030] text-white py-3 rounded-lg font-heading font-bold uppercase disabled:opacity-60 hover:bg-red-700 active:scale-95 transition-all duration-200"
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}
