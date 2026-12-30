import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { type ReactNode } from "react";
import localFont from "next/font/local";
// Geist Smart (the all-eight-features mix of blakecyze/smart-fonts) is the
// global sans face and is declared in globals.css from public/fonts, so the
// standalone build copies it with the public directory. It is preloaded in
// the head below. Medium and heavier labels use the variable Geist face
// declared in the same stylesheet, without an additional preload.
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
import { BRAND_COLORS } from "@/lib/brand-mark";
import { OG_IMAGE } from "@/lib/seo";
import {
  SITE_COUNTRY,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OPERATOR,
  SITE_TAGLINE,
  SITE_URL,
} from "@/lib/site";
import { PwaRuntime } from "@/components/PwaRuntime";
import "./globals.css";

/**
 * iOS standalone launch screens. Each entry pairs a dark launch image with a
 * light fallback for the same Device Metrics values so the app opens on its
 * own ground instead of a white flash.
 */
const STARTUP_DEVICES = [
  { name: "iphone16promax", width: 440, height: 956, ratio: 3 },
  { name: "iphone16pro", width: 402, height: 874, ratio: 3 },
  { name: "iphone15", width: 393, height: 852, ratio: 3 },
  { name: "iphone15plus", width: 430, height: 932, ratio: 3 },
  { name: "iphone13promax", width: 428, height: 926, ratio: 3 },
  { name: "iphone13", width: 390, height: 844, ratio: 3 },
  { name: "iphone11pro", width: 375, height: 812, ratio: 3 },
  { name: "iphone11", width: 414, height: 896, ratio: 2 },
  { name: "iphone8plus", width: 414, height: 736, ratio: 3 },
  { name: "iphonese", width: 375, height: 667, ratio: 2 },
  { name: "ipad102", width: 810, height: 1080, ratio: 2 },
  { name: "ipadair", width: 820, height: 1180, ratio: 2 },
  { name: "ipadpro11", width: 834, height: 1194, ratio: 2 },
  { name: "ipadpro12", width: 1024, height: 1366, ratio: 2 },
  { name: "ipadmini", width: 744, height: 1133, ratio: 2 },
  { name: "ipad97", width: 768, height: 1024, ratio: 2 },
] as const;

const STARTUP_IMAGES = STARTUP_DEVICES.flatMap(({ name, width, height, ratio }) => {
  const base = `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`;
  return [
    {
      url: `/splash/${name}-dark.png`,
      media: `${base} and (prefers-color-scheme: dark)`,
    },
    {
      url: `/splash/${name}.png`,
      media: `${base} and (prefers-color-scheme: light)`,
    },
  ];
});
// Fonts (see the font tokens in globals.css): Geist Smart carries display,
// prose, labels and figures, with all eight smart-fonts features on.
// Geist Mono is kept only where a fixed advance matters (reference codes,
// code blocks, timestamps, graph frames), loaded through next/font/local so
// it is self-hosted and not preloaded. No request leaves for a font CDN at
// runtime.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: ${SITE_TAGLINE}`,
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
    // Edge-to-edge under the status bar in standalone mode; the dynamic
    // theme-color pair below tells iOS which contrast to use for its glyphs.
    statusBarStyle: "black-translucent",
    startupImage: STARTUP_IMAGES,
  },
  openGraph: {
    type: "website",
    locale: "en_ZA",
    url: "/",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [{ ...OG_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [{ ...OG_IMAGE }],
  },
  // Search engine optimizations
  keywords: [
    "medical aid comparison South Africa",
    "hospital plan South Africa",
    "medical aid renewal 2027",
    "car insurance comparison South Africa",
    "car insurance excess",
    "personal loan comparison South Africa",
    "credit card comparison South Africa",
    "home loan affordability South Africa",
    "indicative rates",
    "QuoteDesk",
    "ClearCompare SA",
  ],
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND_COLORS.lightGround },
    { media: "(prefers-color-scheme: dark)", color: BRAND_COLORS.darkGround },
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
const THEME_SCRIPT = `try{if(location.pathname==="/app"&&!location.search&&!matchMedia("(display-mode: standalone)").matches&&!navigator.standalone){document.documentElement.dataset.cold="1";try{if(sessionStorage.getItem("truequote.chat"))document.documentElement.dataset.resume="1"}catch(e){}}}catch(e){}try{var c=function(r){var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute("content",r==="dark"?"${BRAND_COLORS.darkGround}":"${BRAND_COLORS.lightGround}")};var q=window.matchMedia("(prefers-color-scheme: dark)");var t=null;try{t=localStorage.getItem("truequote.theme")}catch(e){}if(t!=="light"&&t!=="dark"){t=q.matches?"dark":"light"}document.documentElement.dataset.theme=t;c(t);try{q.addEventListener("change",function(){var s=null;try{s=localStorage.getItem("truequote.theme")}catch(e){}if(s==="light"||s==="dark")return;var r=q.matches?"dark":"light";document.documentElement.dataset.theme=r;c(r)})}catch(e){}}catch(e){}`;
/**
 * Captures the Chromium install prompt before hydration so the settings
 * install button can offer it later, and records an installed event so the
 * button can retire once the app has been added to the home screen.
 */
const INSTALL_PROMPT_SCRIPT = `try{window.addEventListener("beforeinstallprompt",function(e){try{e.preventDefault()}catch(_){}window.__quotedeskInstallPrompt=e;window.dispatchEvent(new Event("quotedesk:installprompt"))});window.addEventListener("appinstalled",function(){window.__quotedeskInstallPrompt=null;window.__quotedeskAppInstalled=true;window.dispatchEvent(new Event("quotedesk:installed"))})}catch(e){}`;
/**
 * Applies saved display settings (large text, high contrast, reduced motion)
 * before first paint, so nothing flashes from small to large or low to high contrast.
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
      url: `${SITE_URL}/app`,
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
      className={`${GeistMono.variable} h-full antialiased`}
      data-theme="light"
    >
      <head>
        {/* Safari still keys standalone mode off the Apple-prefixed name;
            Next metadata emits only the standard mobile-web-app-capable. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <link
          rel="preload"
          href="/fonts/GeistSmart-2.0.0.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: DISPLAY_SETTINGS_SCRIPT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: DRAFT_CAPTURE_SCRIPT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_SCRIPT }} />
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: STRUCTURED_DATA }}
        />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        {children}
        <PwaRuntime />
      </body>
    </html>
  );
}
