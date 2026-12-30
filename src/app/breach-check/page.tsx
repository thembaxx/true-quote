import type { Metadata } from "next";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { BreachCheck } from "@/components/BreachCheck";
import { RelatedPages } from "@/components/RelatedPages";
import { CreditLine } from "@/components/CreditLine";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/breach-check");

export default function BreachCheckPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <JsonLd data={breadcrumbSchema([{ name: "Breach check", path: "/breach-check" }])} />
      <PageHeader title="Breach check" />
      <main className="mx-auto w-full max-w-[48rem] px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 max-[23rem]:px-3 sm:px-6 sm:pt-10">
        <h1 className="text-balance text-title-1 font-semibold text-ink">
          Check what has already leaked
        </h1>
        <p className="mt-4 max-w-[38rem] text-pretty text-body text-ink-muted">
          Look up an email address against public breach indexes, and check whether a password
          appears in a known leak. Nothing you type here is stored by QuoteDesk.
        </p>
        <div className="mt-8">
          <BreachCheck />
        </div>
        <RelatedPages pages={["/privacy", "/data-usage", "/help"]} />
        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
