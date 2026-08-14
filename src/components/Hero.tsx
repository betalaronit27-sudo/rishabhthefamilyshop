"use client";
import Image from 'next/image';

export default function Hero() {
  return (
    <section id="home" className="relative min-h-[560px] h-[64vh] md:h-[78vh] flex items-center justify-center bg-black overflow-hidden">
      <div className="absolute inset-0">
        <Image
          src="https://images.pexels.com/photos/1766604/pexels-photo-1766604.jpeg"
          alt="Workspace and fashion"
          fill
          priority
          className="object-cover w-full h-full"
          unoptimized
        />
        <div className="absolute inset-0 bg-black/50" />
      </div>

      <div className="container mx-auto px-4 sm:px-6 relative z-10 text-center text-white">
        <div className="mx-auto max-w-4xl space-y-6">
          <h1 className="font-orbitron text-4xl sm:text-6xl md:text-7xl lg:text-[6rem] uppercase tracking-[0.1em] sm:tracking-[0.16em] md:tracking-[0.2em] leading-[0.95]">
            RISHABH
          </h1>
          <h2 className="font-montserrat-alt text-xs sm:text-sm md:text-base uppercase tracking-[0.16em] sm:tracking-[0.24em] md:tracking-[0.32em] text-gray-200">
            YOUR FAMILY'S FASHION DESTINATION
          </h2>
          <p className="mx-auto max-w-2xl text-sm sm:text-base md:text-lg text-gray-200/90 font-light leading-relaxed">
            Discover timeless elegance and modern styles for every member of your family. Quality fashion that brings everyone together.
          </p>
          <a
            href="#categories"
            onClick={(e) => {
              e.preventDefault();
              document.querySelector('#categories')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex max-w-full items-center justify-center rounded-full bg-[#c53030] px-6 sm:px-10 py-3 text-xs sm:text-sm font-semibold uppercase tracking-[0.18em] sm:tracking-[0.28em] text-white shadow-lg shadow-red-800/30 transition duration-200 hover:bg-red-700 active:scale-95"
          >
            Discover Collections
          </a>
        </div>
      </div>
    </section>
  );
}
