"use client";
import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useStore } from './store/useStore';

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { cart, isCartOpen, setCartOpen, searchQuery, setSearchQuery } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(searchQuery);

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navLinks = [
    { href: '/#home', label: 'Home' },
    { href: '/#categories', label: 'Shop' },
    { href: '/#products', label: 'New Collection' },
    { href: '/orders', label: 'Orders' },
    { href: '/#contact', label: 'Contact' },
  ];

  useEffect(() => {
    setSearchDraft(searchQuery);
  }, [searchQuery]);

  const applySearch = useCallback((value: string) => {
    setSearchQuery(value);
    window.dispatchEvent(new CustomEvent('shopSearchSubmitted', { detail: value }));

    if (value.trim() && pathname !== '/') {
      router.push('/#products');
    }
  }, [pathname, router, setSearchQuery]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== searchQuery) {
        applySearch(searchDraft);
      }
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [applySearch, searchDraft, searchQuery]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    applySearch(searchDraft);
  };

  const renderSearchInput = () => (
    <div className="relative">
      <input
        type="search"
        placeholder="Search for products..."
        className="w-full pl-4 pr-10 py-2 border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent"
        value={searchDraft}
        onChange={(e) => setSearchDraft(e.target.value)}
      />
      <svg className="w-5 h-5 absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
      </svg>
    </div>
  );

  return (
    <header className="bg-white/80 backdrop-blur-lg text-brand-primary sticky top-0 z-50 shadow-sm">
      <nav className="container mx-auto px-3 sm:px-5 py-2.5 sm:py-3 flex justify-between items-center gap-3">
        <Link href="/" className="min-w-0 flex flex-col items-start leading-none">
          <span className="font-orbitron text-xl sm:text-2xl lg:text-3xl font-bold text-brand-primary tracking-[0.12em] sm:tracking-[0.18em]">RISHABH</span>
          <span className="font-montserrat-alt text-[9px] sm:text-[11px] text-brand-secondary tracking-[.14em] sm:tracking-[.22em] mt-1 uppercase">The Family Shop</span>
        </Link>
        <div className="hidden xl:flex items-center space-x-8 font-medium">
          {navLinks.map(link => (
            <Link key={link.href} href={link.href} className="hover:text-brand-accent transition duration-300">
              {link.label}
            </Link>
          ))}
        </div>
        <form onSubmit={handleSearchSubmit} className="w-full max-w-xs hidden xl:block">
          {renderSearchInput()}
        </form>
        <div className="flex items-center">
          <button onClick={() => setCartOpen(!isCartOpen)} className="relative text-brand-primary hover:text-brand-accent transition duration-300 ml-4">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"></path>
            </svg>
            {cartItemCount > 0 && <span className="cart-item-count">{cartItemCount}</span>}
          </button>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="ml-4 xl:hidden focus:outline-none text-brand-primary">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7"></path>
            </svg>
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="xl:hidden px-4 sm:px-5 pb-4 bg-white/95">
          {navLinks.map(link => (
            <Link key={link.href} href={link.href} className="block py-2 text-brand-primary hover:text-brand-accent" onClick={() => setMobileMenuOpen(false)}>
              {link.label}
            </Link>
          ))}
          <form onSubmit={handleSearchSubmit} className="mt-4">
            {renderSearchInput()}
          </form>
        </div>
      )}
    </header>
  );
}
