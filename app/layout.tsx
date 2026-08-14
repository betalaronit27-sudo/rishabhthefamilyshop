import type { Metadata } from "next";
import { Poppins, Oswald, Orbitron, Montserrat_Alternates } from "next/font/google";
import "./globals.css";
import SecurityProvider from "../src/components/SecurityProvider";
import { buildMetadata, JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";
const GOOGLE_SITE_VERIFICATION = "9pinrx3I_-4Dqie_PvWJIl1IsmcWjDg6bEBWKlILnj8";

// 1. Setup the fonts from your original design
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-poppins",
});

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-oswald",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-orbitron",
});

const montserratAlt = Montserrat_Alternates({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-montserrat-alt",
});

export const metadata: Metadata = {
  ...buildMetadata(),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || GOOGLE_SITE_VERIFICATION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth" data-scroll-behavior="smooth">
      {/* 2. Apply the font variables here */}
      <body className={`${poppins.variable} ${oswald.variable} ${orbitron.variable} ${montserratAlt.variable} font-sans antialiased bg-brand-background text-brand-primary`}>
        <JsonLd data={websiteJsonLd()} />
        <JsonLd data={organizationJsonLd()} />
        <SecurityProvider>
          {children}
        </SecurityProvider>
      </body>
    </html>
  );
}
