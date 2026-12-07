import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://true-quote-ten.vercel.app"),
  title: {
    default: "True Quote — the quote desk",
    template: "%s — True Quote",
  },
  description:
    "Ask once. True Quote compares South African medical aid, car cover and personal loans, then shows the rate-table line behind every rand.",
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
    title: "True Quote — the quote desk",
    description:
      "One sentence in. A checked comparison out. Medical aid, car cover and personal loans, with the rate-table line behind every rand.",
  },
  twitter: {
    card: "summary_large_image",
    title: "True Quote — the quote desk",
    description:
      "One sentence in. A checked comparison out. South African rates, with the fine print attached.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0f" },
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
      className={`${jakartaSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
