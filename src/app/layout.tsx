import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { GoeistSans } from "goeist/font/sans";
import { GoeistMono } from "goeist/font/mono";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://true-quote-ten.vercel.app"),
  title: {
    default: "True Quote — quotes that come with receipts",
    template: "%s — True Quote",
  },
  description:
    "Compare South African medical aid, car cover and personal loans in one conversation. Every figure carries the rate-table line and the catch behind it.",
  applicationName: "True Quote",
  appleWebApp: {
    capable: true,
    title: "True Quote",
    statusBarStyle: "black-translucent",
  },
  keywords: [
    "medical aid comparison South Africa",
    "car insurance comparison",
    "personal loan comparison",
    "indicative rates",
    "True Quote",
  ],
  openGraph: {
    type: "website",
    locale: "en_ZA",
    siteName: "True Quote",
    title: "True Quote — quotes that come with receipts",
    description:
      "One sentence in. A checked comparison out. Medical aid, car cover and personal loans, with the rate-table line behind every rand.",
  },
  twitter: {
    card: "summary_large_image",
    title: "True Quote — quotes that come with receipts",
    description:
      "One sentence in. A checked comparison out. South African rates, with the fine print attached.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f2e9" },
    { media: "(prefers-color-scheme: dark)", color: "#0f110d" },
  ],
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Applies the saved theme before first paint, so neither theme flashes.
 * Runs before hydration; the html element carries suppressHydrationWarning
 * because the attribute is set outside React.
 */
const THEME_SCRIPT = `try{var t=localStorage.getItem("truequote.theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-ZA"
      suppressHydrationWarning
      className={`${GoeistSans.variable} ${GoeistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
