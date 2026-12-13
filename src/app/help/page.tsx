import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
// Server component: Phosphor's ssr entry (the main entry's createContext is client-only).
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { HelpGraphic } from "@/components/ui/HelpGraphic";
import { ContactNote } from "@/components/ContactNote";
import { CreditLine } from "@/components/CreditLine";
import HelpFaq from "./faq.mdx";

export const metadata: Metadata = {
  title: "Help & frequently asked questions",
  description: "How QuoteDesk compares, where its prices come from, and what locking a quote does.",
  alternates: { canonical: "/help" },
  openGraph: {
    title: "Help & frequently asked questions: QuoteDesk",
    description:
      "How QuoteDesk compares, where its prices come from, and what locking a quote does.",
    url: "/help",
  },
};

/**
 * Help centre (Link support pattern, research doc 08 §3): short answers
 * first, in the open. The questions live in faq.mdx inside an mdxcn Faq
 * frame (plans/019 MDX pilot), every answer grounded in the behaviour
 * the desk already states on the Privacy and Data Usage pages. The FAQ
 * frame sits on the mono grid (Geist Mono, loaded by the root layout),
 * as in the Receipt.
 */
// Static help content: the App Shell must never render at request time
// (Cache Components guard — fails the build if dynamic content sneaks in).
export const ensureStatic = "shell";

export default function HelpPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <main className="mx-auto w-full max-w-[52rem] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft aria-hidden className="size-4" weight="bold" />
          Back to the quote desk
        </Link>

        <h1 className="mt-6 text-balance text-title-2 text-ink">
          Help &amp; frequently asked questions
        </h1>
        <p className="mt-6 max-w-wide text-body text-ink-muted">
          Short answers first. Anything here that does not match what the desk does, the behaviour
          you can see wins.
        </p>

        {/* Agents-card graphic language (research doc 08 §8): halftone dot
          fade with two tilted tiles — CSS only, no image requests. */}
        <HelpGraphic />

        <div className="mt-8">
          <h2 className="sr-only">Frequently asked questions</h2>
          <div style={{ "--graph-surface": "var(--color-page)" } as CSSProperties}>
            <HelpFaq />
          </div>
        </div>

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
          pages cover what is kept and who sees it. For anything else,{" "}
          <ContactNote variant="help" />
        </p>

        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
