import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // This connects the fonts we added in layout.tsx to Tailwind
        sans: ['var(--font-poppins)', 'sans-serif'],
        heading: ['var(--font-oswald)', 'sans-serif'],
        orbitron: ['var(--font-orbitron)', 'sans-serif'],
      },
      colors: {
        brand: {
          primary: '#1a202c', // Your original dark charcoal
          accent: '#c53030',  // Your original red
        }
      }
    },
  },
  plugins: [],
};
export default config;