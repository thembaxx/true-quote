import type { Metadata } from "next";
import { Hero } from "@/components/landing/hero";
import { ComparisonPreview } from "@/components/landing/comparison-preview";
import { ReceiptProof } from "@/components/landing/receipt-proof";
import { Faq } from "@/components/landing/faq";
import { ClosingCta } from "@/components/landing/closing-cta";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/site-footer";

export const metadata: Metadata = {
  title: "True Quote · Quotes that come with receipts",
  description:
    "Compare medical aid, car cover and personal loans in one sentence. Every figure is checked against the 2025 rate table, with the catch visible.",
};

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ink focus:px-4 focus:text-footnote focus:font-semibold focus:text-canvas"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <ComparisonPreview />
        <ReceiptProof />
        <Faq />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  );
}
