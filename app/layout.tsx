import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Noto_Naskh_Arabic } from "next/font/google";

import { SiteHeader } from "@/components/site-header";
import { themeScript } from "@/lib/theme";
import "./globals.css";

// Body text: clean and very legible at small sizes.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });

// Headings: an elegant, warm serif. latin-ext covers transliteration (ḍ, ṣ, ā…).
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz", "SOFT"],
});

// Arabic terms, shown right-to-left.
const naskh = Noto_Naskh_Arabic({
  variable: "--font-naskh",
  subsets: ["arabic"],
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "CPSS Prep", template: "%s · CPSS Prep" },
  description: "Revise the AAOIFI Shari'ah Standards for the CPSS exam.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#12171c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      // The theme script sets the "dark" class before React hydrates.
      suppressHydrationWarning
      className={`${inter.variable} ${fraunces.variable} ${naskh.variable} h-full antialiased`}
    >
      <head>
        {/* Runs before first paint so there is no flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
