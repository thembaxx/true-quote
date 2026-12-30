import type { Metadata } from "next";
import { RelatedPages } from "@/components/RelatedPages";
import type { CSSProperties } from "react";
import { ContactNote } from "@/components/ContactNote";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { datasetFreshnessLine, datasetScopeLine } from "@/lib/dataset-scope";
import { pageMetadata } from "@/lib/seo";
import HelpFaq from "./faq.mdx";

export const metadata: Metadata = pageMetadata("/help");

const HELP_FAQ_SCHEMA: Record<string, unknown> = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Do I need an account?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. We only ask for details that affect the price, such as age, province or household size. Skip those questions and you can still get a general answer. We never ask for an ID number, bank details or medical records.",
      },
    },
    {
      "@type": "Question",
      name: "Where do the prices come from?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Medical aid prices come from published scheme rate cards. Other comparisons use labelled indicative figures. QuoteDesk checks each amount against its source before you can shortlist it.",
      },
    },
    {
      "@type": "Question",
      name: "What does shortlisting do?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "It saves a dated record of the comparison you saw. It is not an application. Shortlisting stores the comparison with a server-issued reference and the date, and lets you download a PDF schedule. Underwriting and final acceptance still sit with the provider, and credit comparisons still need an affordability assessment. An indicative premium or instalment is not an offer.",
      },
    },
    {
      "@type": "Question",
      name: "Will a provider contact me?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Only if you tick the callback box. It is unchecked by default. Nothing is sent to a provider unless you ask for a callback. When you do, your contact details are stored with the dated summary and shared with the provider of the quote you shortlisted, for that one call. Leaving the box unticked means no provider ever receives your details.",
      },
    },
    {
      "@type": "Question",
      name: "Where is my information kept?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "In this tab, on this device, and on the server, tied to a random comparison id, not your name. The conversation and intake draft live in session storage until you close the tab. Creating a branch, keeping a GP scenario or saving a decision also saves the conversation, profile and saved notes on this device unless you choose tab-only storage in Branches. To remove that copy, open Comparison history in the desk menu. Saved quotes and your theme stay on this device until you clear them. The server keeps the finished turn and its rate-table rows so a shortlisted quote can be re-checked; income figures are redacted from that record.",
      },
    },
    {
      "@type": "Question",
      name: "How do I compare privately?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Open Review decision below a comparison. Choose two options, then compare monthly cost, restrictions or a charge listed for both. Save the decision to return to it. To remove a private note, choose Remove note and save again. Open Preview report to see exactly what will be shared. Your notes stay in the browser. You can choose whether to include comparison inputs, then copy the report or download a PDF.",
      },
    },
    {
      "@type": "Question",
      name: "Delete saved quotes?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Choose Remove on a saved quote in the compare shelf. Starting a new comparison keeps your saved quotes. Clearing site data removes all saved quotes and your theme choice from this browser.",
      },
    },
    {
      "@type": "Question",
      name: "Cut off or unverified?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Choose Compare again to retry. You can only shortlist a complete comparison after QuoteDesk checks the figures.",
      },
    },
  ],
};

/**
 * Help centre (Link support pattern, research doc 08 §3): short answers
 * first, in the open. The questions live in faq.mdx inside an mdxcn Faq
 * frame (plans/019 MDX pilot), every answer grounded in the behaviour
 * the desk already states on the Privacy and Data Usage pages. The FAQ
 * frame sits on the mono grid (Geist Mono, loaded by the root layout),
 * as in the Receipt.
 */
export default function HelpPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <JsonLd data={breadcrumbSchema([{ name: "Help", path: "/help" }])} />
      <JsonLd data={HELP_FAQ_SCHEMA} />
      <PageHeader title="Help" />
      <main className="mx-auto w-full max-w-[48rem] px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 max-[23rem]:px-3 sm:px-6 sm:pt-10">
        <h1 className="text-balance text-title-1 font-semibold text-ink">How QuoteDesk works</h1>

        <div className="mt-8">
          <h2 className="sr-only">Frequently asked questions</h2>
          <div style={{ "--graph-surface": "var(--color-page)" } as CSSProperties}>
            <HelpFaq />
          </div>
        </div>

        <section
          aria-labelledby="help-rate-tables"
          className="mt-8 space-y-2 text-body text-ink-muted"
        >
          <h2 id="help-rate-tables" className="text-title-3 font-semibold text-ink">
            What’s in the rate tables
          </h2>
          <p>{datasetScopeLine()}. These tables do not cover the whole market.</p>
          <p>{datasetFreshnessLine()}</p>
        </section>

        <RelatedPages pages={["/privacy", "/data-usage", "/limits"]} />
        <p className="mt-4 text-body text-ink-muted">
          <ContactNote variant="help" />
        </p>

        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
