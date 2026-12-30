import type { Metadata } from "next";
import { RelatedPages } from "@/components/RelatedPages";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { RenewalCheck } from "@/components/RenewalCheck";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/renewal");

export default function RenewalPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <JsonLd data={breadcrumbSchema([{ name: "Medical aid renewal check", path: "/renewal" }])} />
      <PageHeader title="Renewal check" />
      <main className="mx-auto w-full max-w-[48rem] px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 max-[23rem]:px-3 sm:px-6 sm:pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pt-10 print:max-w-none print:p-0">
        <div data-print-hide className="print:hidden">
          <h1 className="text-balance text-title-1 font-semibold text-ink">
            Check your medical aid renewal
          </h1>
          <p className="mt-4 max-w-[38rem] text-pretty text-body text-ink-muted">
            See what your plan costs in 2027. These tables cover {MEDICAL_PLANS.length} plans, not
            the whole market.
          </p>
        </div>
        <div className="mt-8 print:mt-0">
          <RenewalCheck />
        </div>
        <div data-print-hide className="print:hidden">
          <RelatedPages pages={["/limits", "/help"]} />
          <CreditLine className="mt-12" />
        </div>
      </main>
    </div>
  );
}
