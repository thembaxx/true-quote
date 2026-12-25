import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ContactNote } from "@/components/ContactNote";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { datasetFreshnessLine, datasetScopeLine } from "@/lib/dataset-scope";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";
import HelpFaq from "./faq.mdx";

export const metadata: Metadata = pageMetadata("/help");
=======
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";
import HelpFaq from "./faq.mdx";

export const metadata: Metadata = {
  title: "Help & frequently asked questions",
  description: "How QuoteDesk compares, where its prices come from, and what locking a quote does.",
  alternates: { canonical: "/help" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "Help & frequently asked questions: QuoteDesk",
    description:
      "How QuoteDesk compares, where its prices come from, and what locking a quote does.",
    url: "/help",
  },
  twitter: {
    card: "summary_large_image",
    title: "Help & frequently asked questions: QuoteDesk",
    description:
      "How QuoteDesk compares, where its prices come from, and what locking a quote does.",
  },
};

const HELP_FAQ_SCHEMA: Record<string, unknown> = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Do I need an account or a phone number to compare?",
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
        text: "Every rand on a card matches a line in the dataset behind it: published scheme rate cards for medical aid and clearly labelled indicative datasets elsewhere. The same match runs on the server before a quote can be shortlisted. A figure the datasets cannot back is refused before it reaches the screen.",
      },
    },
    {
      "@type": "Question",
      name: "What does shortlisting a quote do?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "It saves a dated record of the comparison you saw. It is not an application. Shortlisting stores the comparison with a server-issued reference and the date, and lets you download a PDF schedule. Underwriting and final acceptance still sit with the provider, and credit comparisons still need an affordability assessment.",
      },
    },
    {
      "@type": "Question",
      name: "Will a provider contact me?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Only if you tick the callback box. It is unchecked by default. Nothing is sent to a provider unless you ask for a callback. Leaving the box unticked means no provider ever receives your details.",
      },
    },
    {
      "@type": "Question",
      name: "Where is my information kept?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "In this tab, on this device, and on the server, tied to a random comparison id, not your name. The conversation and intake draft live in session storage until you close the tab. Saved quotes and your theme stay on this device until you clear them. Income figures are redacted from the server record.",
      },
    },
    {
      "@type": "Question",
      name: "How do I delete my saved quotes?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Remove them in the compare shelf, or clear site data in your browser. Starting a new comparison clears this tab's conversation but keeps your shelf; clearing site data removes the shelf and your theme choice as well.",
      },
    },
  ],
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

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
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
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

        <p className="mt-8 text-body text-ink-muted">
          Still stuck? The{" "}
          <Link
            href="/privacy"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/data-usage"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Data Usage
          </Link>{" "}
          pages cover what is kept and who sees it. See also{" "}
          <Link
            href="/limits"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            what QuoteDesk cannot answer yet
          </Link>
          . For anything else, <ContactNote variant="help" />
        </p>

        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
