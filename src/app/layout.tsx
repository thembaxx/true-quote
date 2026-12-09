import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { GeistSans } from "geist/font/sans";

// Geist Mono is deliberately not loaded here: its only designed use is the
// quote reference in Receipt (which scopes the variable class itself), and
// every other font-mono role falls back to the system mono stack. Loading
// a second font family on every page taxed the low-bandwidth audience for
// a receipt almost nobody sees on first paint.
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://true-quote-ten.vercel.app"),
  title: {
    default: "QuoteDesk: Ask once. Compare side by side.",
    template: "%s: QuoteDesk",
  },
  description:
    "Ask once. Compare side by side. QuoteDesk compares South African medical aid, car cover and personal loans, then shows the rate-table line behind every rand.",
  applicationName: "QuoteDesk",
  appleWebApp: {
    capable: true,
    title: "QuoteDesk",
    statusBarStyle: "black-translucent",
  },
  keywords: [
    "medical aid comparison South Africa",
    "car insurance comparison",
    "personal loan comparison",
    "indicative rates",
    "QuoteDesk",
  ],
  openGraph: {
    type: "website",
    locale: "en_ZA",
    siteName: "QuoteDesk",
    title: "QuoteDesk: Ask once. Compare side by side.",
    description:
      "Ask once. Compare side by side. Medical aid, car cover and personal loans, with the rate-table line behind every rand.",
  },
  twitter: {
    card: "summary_large_image",
    title: "QuoteDesk: Ask once. Compare side by side.",
    description:
      "Ask once. Compare side by side. South African rates, with the fine print attached.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Android Chrome: shrink the layout viewport when the keyboard opens
  // (the default only shrinks the visual one), so the docked follow-up
  // composer at the bottom of the page sits above the keyboard instead
  // of underneath it. iOS ignores the directive and keeps its own model.
  interactiveWidget: "resizes-content",
};

/**
 * Applies the saved theme before first paint, so neither theme flashes.
 * Runs before hydration; the html element carries suppressHydrationWarning
 * because the attribute is set outside React.
 */
const THEME_SCRIPT = `try{let t=localStorage.getItem("truequote.theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-ZA"
      suppressHydrationWarning
      className={`${GeistSans.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
