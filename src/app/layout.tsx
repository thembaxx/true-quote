import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GoeistMono } from "goeist/font/mono";
import { GoeistSans } from "goeist/font/sans";
import { GoeistSerif } from "goeist/font/serif";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClearCompare SA — every price has a receipt",
  description:
    "Intent-driven comparison for South African medical aid, insurance and personal credit. Each figure traces back to a rate table.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GoeistSans.variable} ${GoeistSerif.variable} ${GoeistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">{children}</body>
    </html>
  );
}
