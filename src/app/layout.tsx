import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { GoeistMono } from "goeist/font/mono";
import { GoeistSans } from "goeist/font/sans";
import { GoeistSerif } from "goeist/font/serif";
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
  themeColor: "#f6f3ec",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-ZA"
      className={`${GoeistSans.variable} ${GoeistSerif.variable} ${GoeistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
