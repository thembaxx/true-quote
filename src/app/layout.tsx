import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

const Analytics = () => null;

// Geist only (see the font tokens in globals.css): Geist Sans carries every
// prose, label, figure and display role (display stays at weight 400,
// tracked tight by the ramp tokens; 500/600/700 serve emphasis). Geist Mono
// is the same family in its mono cut, loaded once here for the roles that
// need a fixed advance: the quote reference, code, the audit timestamps
// and the graph frames. Both are variable fonts self-hosted by next/font
// (via the geist package), so no request leaves for Google Fonts at
// runtime and the low-bandwidth cost is one file per cut.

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
    { media: "(prefers-color-scheme: light)", color: "#f8f8f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e12" },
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
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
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
