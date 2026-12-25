import type { Metadata } from "next";
import Link from "next/link";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { RenewalCheck } from "@/components/RenewalCheck";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("/renewal");
=======
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Medical aid renewal check",
  description:
    "What the published 2027 medical scheme tables say your household will pay, set against what you pay now, with the catch first.",
  alternates: { canonical: "/renewal" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "Medical aid renewal check: QuoteDesk",
    description:
      "What the published 2027 medical scheme tables say your household will pay, set against what you pay now, with the catch first.",
    url: "/renewal",
  },
  twitter: {
    card: "summary_large_image",
    title: "Medical aid renewal check: QuoteDesk",
    description:
      "What the published 2027 medical scheme tables say your household will pay, set against what you pay now, with the catch first.",
  },
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

export default function RenewalPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <JsonLd data={breadcrumbSchema([{ name: "Medical aid renewal check", path: "/renewal" }])} />
      <PageHeader title="Renewal check" />
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-24 pt-6 sm:px-8 sm:pb-20 sm:pt-10 print:max-w-none print:p-0">
        <div data-print-hide className="print:hidden">
          <h1 className="text-balance text-title-1 font-semibold text-ink">
            Check your medical aid renewal
          </h1>
          <p className="mt-4 max-w-[38rem] text-pretty text-body text-ink-muted">
            What the published 2027 tables say your household will pay a month, set against the
            figure you pay now. The catch comes first, and every rand names the table it was read
            from.
          </p>
          <p className="mt-2 max-w-[38rem] text-pretty text-callout text-ink-muted">
            These tables hold {MEDICAL_PLANS.length} published 2027 medical plans. That is not the
            whole market, and the desk says so rather than ranking a short list as if it were.
          </p>
        </div>
        <div className="mt-8 print:mt-0">
          <RenewalCheck />
        </div>
        <div data-print-hide className="print:hidden">
          <p className="mt-10 text-callout text-ink-muted">
            <Link
              href="/limits"
              className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              What these tables cannot answer yet
            </Link>{" "}
            or{" "}
            <Link
              href="/help"
              className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              read how the desk works
            </Link>
            .
          </p>
          <CreditLine className="mt-12" />
        </div>
      </main>
    </div>
  );
}
