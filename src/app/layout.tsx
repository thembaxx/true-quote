import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GoeistSans } from "goeist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClearCompare SA",
  description:
    "Intent-driven comparison for South African medical aid, insurance and personal credit.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GoeistSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
