import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Geist, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

// Two typefaces with a strict role split (see the font tokens in
// globals.css). Circular Pro Book is licensed, so display uses Geist at
// weight 400 — the design spec's named free substitute, tracked tight by
// the ramp tokens and never bolded. Inter carries every body and label
// role (400, 500 for button/strong emphasis, 700 only for inline prose
// emphasis). Both are self-hosted by next/font, so no request leaves for
// Google Fonts at runtime; Geist loads at the single display weight to
// keep the low-bandwidth cost to one extra static cut.
// Geist Mono is deliberately not loaded here: its only designed use is the
// quote reference in Receipt (which scopes the variable class itself), and
// every other font-mono role falls back to the system mono stack.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-inter",
});

const geistDisplay = Geist({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-geist-display",
});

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
    // The purple nav band is what sits at the top of the viewport in both
    // appearances, so the browser chrome takes LS Purple in light.
    { media: "(prefers-color-scheme: light)", color: "#5423e7" },
    { media: "(prefers-color-scheme: dark)", color: "#121217" },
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

// The nonce read below is per-request data: this layout (and every page under it) renders
// dynamically rather than prerendering, which Cache Components requires to be stated.
export const instant = false;

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Per-request nonce from the proxy (src/proxy.ts); absent on prefetches and static
  // fallbacks, where the next.config CSP's 'unsafe-inline' is the governing policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en-ZA"
      suppressHydrationWarning
      className={`${inter.variable} ${geistDisplay.variable} h-full antialiased`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
