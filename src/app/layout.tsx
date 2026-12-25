import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { type ReactNode } from "react";
import localFont from "next/font/local";

// Geist Sans is the geist package's own localFont definition with
// `display: "optional"`: the size-adjusted fallback already matches
// Geist's metrics closely, but at slow-connection arrival times the
// swap still flipped line breaks on text-heavy pages and shoved
// everything below the paragraph down a line (measured CLS 0.012–0.032
// on privacy/help/data-usage under Slow 3G). Optional keeps the first
// load on the fallback instead of moving the page; the preload means
// fast and repeat loads (font cached) still get Geist immediately.
const GeistSans = localFont({
  src: "../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "optional",
});

// Geist Mono is the geist package's own localFont definition with
// preloading turned off: nothing above the fold on any route renders in
// mono (it is the receipt reference, code blocks, audit timestamps and
// graph-frame labels), so its ~70KB must not compete with the entry
// scripts on a slow connection. It still loads on first use and swaps
// in under the same fallback stack the package declares.
const GeistMono = localFont({
  src: "../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  adjustFontFallback: false,
  fallback: [
    "ui-monospace",
    "SFMono-Regular",
    "Roboto Mono",
    "Menlo",
    "Monaco",
    "Liberation Mono",
    "DejaVu Sans Mono",
    "Courier New",
    "monospace",
  ],
  weight: "100 900",
  preload: false,
});
<<<<<<< HEAD
import { OG_IMAGE } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_OPERATOR, SITE_URL } from "@/lib/site";
=======
import {
  SITE_COUNTRY,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OPERATOR,
  SITE_TAGLINE,
  SITE_URL,
} from "@/lib/site";
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
import "./globals.css";

// Geist only (see the font tokens in globals.css): the spec's
// UberMove/UberMoveText are proprietary, so Geist stands in (the
// spec's fallback stack names system fonts only; Geist is the
// self-hosted cut already bundled here, at the spec's 700 display
// weight and 400/500 text weights; normal tracking
// throughout). Geist Sans carries display, prose, labels and
// figures; Geist Mono only where a fixed advance matters: the quote
// reference, code, the audit timestamps and the graph frames. Both are
// variable fonts self-hosted by next/font (both cuts defined above from
// the geist package files: mono so it is not preloaded, sans so it is
// `optional`), so no request leaves for Google Fonts at runtime and the
// low-bandwidth cost is one file per cut, with only the sans on the
// critical path.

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
  referrer: "strict-origin-when-cross-origin",
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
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
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
  keywords: [
    "medical aid comparison South Africa",
<<<<<<< HEAD
    "medical aid renewal 2027",
    "car insurance comparison South Africa",
    "personal loan comparison South Africa",
=======
    "hospital plan South Africa",
    "medical aid renewal 2027",
    "car insurance comparison South Africa",
    "car insurance excess",
    "personal loan comparison South Africa",
    "credit card comparison South Africa",
    "home loan affordability South Africa",
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
    "indicative rates",
    "QuoteDesk",
    "ClearCompare SA",
  ],
  openGraph: {
    type: "website",
    locale: "en_ZA",
    url: "/",
    siteName: SITE_NAME,
<<<<<<< HEAD
    title: "QuoteDesk: Ask once. Compare side by side.",
    description: SITE_DESCRIPTION,
    images: [{ ...OG_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: "QuoteDesk: Ask once. Compare side by side.",
    description: SITE_DESCRIPTION,
    images: [{ ...OG_IMAGE }],
=======
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description:
      "Ask once. Compare side by side. South African medical aid, car cover and personal loans, with the catch and rate-table line behind every rand.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description:
      "Ask once. Compare side by side. South African rates, with the fine print attached and no sign-up.",
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#101012" },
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
const THEME_SCRIPT = `try{if(location.pathname==="/"&&!location.search&&!matchMedia("(display-mode: standalone)").matches&&!navigator.standalone){document.documentElement.dataset.cold="1";try{if(sessionStorage.getItem("truequote.chat"))document.documentElement.dataset.resume="1"}catch(e){}}}catch(e){}try{let t=localStorage.getItem("truequote.theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

/**
 * Applies saved display settings (large text, high contrast) before first
 * paint, so nothing flashes from small to large or low to high contrast.
 * Runs before hydration; suppressHydrationWarning on <html> covers it.
 */
const DISPLAY_SETTINGS_SCRIPT = `try{let s;try{s=JSON.parse(localStorage.getItem("truequote.settings"))}catch(e){s=null}if(s){if(s.largeText)document.documentElement.dataset.largeText="true";if(s.highContrast)document.documentElement.dataset.highContrast="true"}try{let r=null;try{r=localStorage.getItem("truequote:reading")||sessionStorage.getItem("truequote:reading")}catch(e){}if((s&&s.reducedMotion)||(r&&r.split("/")[1]==="lite")||(navigator.connection&&navigator.connection.saveData))document.documentElement.dataset.lowData="true"}catch(e){}}catch(e){}`;

/**
 * Keeps keystrokes typed before hydration. On a slow connection the composer
 * paints before its chunk loads; typing straight away lands in the native
 * textarea, but hydration commits the controlled value ("") over it and the
 * draft-restore effect in IntentBar then reads an already-wiped field. This
 * capture-phase listener (installed before first paint, same slot as the
 * theme script) mirrors every #intent input into the session draft slot
 * IntentBar already restores from, so the restore finds the text instead.
 * After hydration it writes the same value React's own draft effect writes.
 */
const DRAFT_CAPTURE_SCRIPT = `try{addEventListener("input",function(e){var t=e.target;if(t&&t.id==="intent"){try{sessionStorage.setItem("truequote.composer",t.value)}catch(_){}}},true)}catch(e){}`;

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
      alternateName: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo-512.png`,
        width: 512,
        height: 512,
      },
      areaServed: {
        "@type": "Country",
        name: "South Africa",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      alternateName: SITE_OPERATOR,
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
      countriesSupported: SITE_COUNTRY,
      featureList: [
        "Medical aid and hospital plan comparison from published scheme rate cards",
        "2027 medical aid renewal check",
        "Indicative car, home, and life insurance comparisons with excesses upfront",
        "Indicative personal loan comparisons and affordability scenarios",
        "No account or phone number required to compare",
      ],
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "ZAR" },
    },
  ],
}).replace(/</g, "\\u003c");

// Read the nonce before rendering any shell, including the loading boundary.
export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en-ZA"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: DISPLAY_SETTINGS_SCRIPT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: DRAFT_CAPTURE_SCRIPT }} />
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: STRUCTURED_DATA }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
