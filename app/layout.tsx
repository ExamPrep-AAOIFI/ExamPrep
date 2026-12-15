import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Noto_Naskh_Arabic } from "next/font/google";
import { Suspense } from "react";

import { AnnouncementSheet } from "@/components/announcements/announcement-sheet";
import { AmbientGlow } from "@/components/appearance/ambient-glow";
import { BadgeToast } from "@/components/badges/badge-toast";
import { DEFAULT_LOCALE, LOCALE_INFO } from "@/lib/i18n";
import { BottomNav } from "@/components/main-nav";
import { SiteFooter } from "@/components/site-footer";
import { ModeSync } from "@/components/mode/mode-sync";
import { SiteHeader } from "@/components/site-header";
import { InstallInvite } from "@/components/offline/install-invite";
import { OfflineSupport } from "@/components/offline/offline-support";
import { UpdateNotice } from "@/components/update-notice";
import { accentScript } from "@/lib/accent";
import { modeScript } from "@/lib/mode";
import { getMainNav } from "@/lib/navigation";
import { lessonSizeScript, textSizeScript } from "@/lib/text-size";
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
  title: { default: "StudyHub", template: "%s · StudyHub" },
  description:
    "Shari'ah Standards, made clear. Revise the AAOIFI Shari'ah Standards for the CPSS exam.",
  applicationName: "StudyHub",
  appleWebApp: { title: "StudyHub", statusBarStyle: "default" },
  icons: {
    // app/favicon.ico is picked up automatically.
    icon: [{ url: "/brand/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#12241e" },
    // Night ("#18130e") is set by the theme script (lib/theme.ts).
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const nav = getMainNav();
  return (
    <html
      lang={DEFAULT_LOCALE}
      dir={LOCALE_INFO[DEFAULT_LOCALE].dir}
      // The head scripts set the theme classes and text size before React
      // hydrates.
      suppressHydrationWarning
      className={`${inter.variable} ${fraunces.variable} ${naskh.variable} h-full antialiased`}
    >
      <head>
        {/* Run before first paint, so there is no flash of the wrong theme
            or text size. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: accentScript }} />
        <script dangerouslySetInnerHTML={{ __html: textSizeScript }} />
        <script dangerouslySetInnerHTML={{ __html: lessonSizeScript }} />
        <script dangerouslySetInnerHTML={{ __html: modeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* Reads the URL, like the bottom menu. */}
        <Suspense fallback={null}>
          <AmbientGlow />
        </Suspense>
        <Suspense fallback={null}>
          <OfflineSupport />
        </Suspense>
        {/* Keeps the CPSS mode (menu and look) in step with the goal. */}
        <Suspense fallback={null}>
          <ModeSync />
        </Suspense>
        <SiteHeader nav={nav} />
        {children}
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
        {/* They read the URL: on pages whose path is only known per request
            (quiz results), it streams in. */}
        <Suspense fallback={null}>
          <BottomNav navs={nav} />
        </Suspense>
        <Suspense fallback={null}>
          <InstallInvite />
        </Suspense>
        <Suspense fallback={null}>
          <UpdateNotice />
        </Suspense>
        <Suspense fallback={null}>
          <AnnouncementSheet />
        </Suspense>
        <Suspense fallback={null}>
          <BadgeToast />
        </Suspense>
      </body>
    </html>
  );
}
