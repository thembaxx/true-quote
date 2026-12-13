import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { SITE_DESCRIPTION, SITE_NAME, SITE_OPERATOR, SITE_URL } from "@/lib/site";
import "./globals.css";

const Analytics = () => null;

// Geist only (see the font tokens in globals.css): the spec's
// UberMove/UberMoveText are proprietary, so Geist stands in (the v2
// spec's fallback stack names system fonts only; Geist is the
// self-hosted cut already bundled here, at the spec's 700 display
// weight and 400/500 text weights; normal tracking
// throughout). Geist Sans carries display, prose, labels and
// figures; Geist Mono only where a fixed advance matters: the quote
// reference, code, the audit timestamps and the graph frames. Both are
// variable fonts self-hosted by next/font (via the geist package), so no
// request leaves for Google Fonts at runtime and the low-bandwidth cost
// is one file per cut.

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "QuoteDesk: Ask once. Compare side by side.",
    template: "%s: QuoteDesk",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_OPERATOR }],
  publisher: SITE_OPERATOR,
  category: "Finance",
  alternates: {
    canonical: "/",
    // Agent discovery: the plain-text briefing for AI agents and answer
    // engines (llmstxt.org convention), offered as a markdown alternate.
    types: {
      "text/markdown": "/llms.txt",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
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
    url: "/",
    siteName: SITE_NAME,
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
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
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

/**
 * Structured data for search and answer engines: who operates QuoteDesk,
 * the site itself, and the application. Facts only (no ratings, reviews or
 * founding details the site does not state), mirrored from the metadata
 * above and `src/lib/site.ts`.
 */
const STRUCTURED_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_OPERATOR,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en-ZA",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#application`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      description: SITE_DESCRIPTION,
      inLanguage: "en-ZA",
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "ZAR" },
    },
  ],
}).replace(/</g, "\\u003c");

/**
 * The only per-request part of the root layout: the CSP nonce (minted by
 * src/proxy.ts per request) on the two head scripts. Keeping it in its own
 * Suspense hole lets everything else — fonts, metadata, and every static
 * page under this layout — prerender as a static shell (Cache Components /
 * Partial Prefetching) instead of forcing the whole tree dynamic. The hole
 * resolves during the same request (headers() is immediate), so the theme
 * script still lands in the first flush ahead of body paint; the fallback
 * is empty only for the prerendered shell, where the next.config CSP's
 * 'unsafe-inline' governs instead.
 */
async function NonceScripts() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-ZA"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <head>
        <Suspense fallback={null}>
          <NonceScripts />
        </Suspense>
        {/* Structured data stays in the static shell (no nonce, no hole):
            it is a data block crawlers must parse from the first bytes, and
            streaming it through the Suspense hole fragments its JSON with
            segment separators that break parsers. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: STRUCTURED_DATA }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
