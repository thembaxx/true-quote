import type { Metadata } from "next";
import { SiteHeader } from "@/components/landing/site-header";
import { Hero } from "@/components/landing/hero";
import { AppPreview } from "@/components/landing/app-preview";
import { ReceiptProof } from "@/components/landing/receipt-proof";
import { Categories } from "@/components/landing/categories";
import { ProviderMarquee } from "@/components/landing/provider-marquee";
import { Principles } from "@/components/landing/principles";
import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { SiteFooter } from "@/components/landing/site-footer";
import { PREVIEW_THREADS, PROOF } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Quotes that come with receipts",
  description:
    "True Quote compares medical aid, car cover and personal loans in one conversation, then shows the rate-table line behind every rand. Indicative 2025 South African rates.",
};

export default function Home() {
  return (
    <div id="top" className="min-h-dvh">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <AppPreview threads={PREVIEW_THREADS} />
        <ReceiptProof proof={PROOF} />
        <Categories />
        <ProviderMarquee />
        <Principles />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
