import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { CreditLine } from "@/components/CreditLine";
import { parseImpossible } from "@/lib/impossible-page";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "What QuoteDesk cannot answer yet",
  description:
    "Questions the desk cannot price honestly from dated rate tables, and what it can still do instead.",
  alternates: { canonical: "/limits" },
  openGraph: {
    title: "What QuoteDesk cannot answer yet",
    description:
      "Questions the desk cannot price honestly from dated rate tables, and what it can still do instead.",
    url: "/limits",
  },
};

function readLimits() {
  try {
    const markdown = readFileSync(join(process.cwd(), "IMPOSSIBLE.md"), "utf8");
    return parseImpossible(markdown);
  } catch {
    return [];
  }
}

export default function LimitsPage() {
  const entries = readLimits();
  return (
    <div className="min-h-dvh bg-page text-ink">
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft aria-hidden className="size-4" weight="bold" />
          Back to the quote desk
        </Link>
        <h1 className="mt-6 text-balance text-title-1 font-semibold text-ink">
          What QuoteDesk cannot answer yet
        </h1>
        <p className="mt-4 text-pretty text-body text-ink-muted">
          These are the questions the rate tables cannot answer honestly today. Each one says what
          is missing and what the desk can still do instead. When a check shows one is now possible,
          it moves to the list of things that work.
        </p>
        {entries.length === 0 ? (
          <p className="mt-6 text-body text-ink-muted">
            The limits list could not be read right now. Try another comparison, or come back later.
          </p>
        ) : (
          <ul className="mt-8 flex flex-col gap-6">
            {entries.map((entry) => (
              <li key={entry.id} className="rounded-card border border-line bg-shell px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-title-3 font-semibold text-ink">{entry.title}</h2>
                  <span
                    className={
                      entry.status === "resolved"
                        ? "rounded-full bg-verify-soft px-2.5 py-0.5 text-caption font-semibold text-verify"
                        : "rounded-full bg-warn-soft px-2.5 py-0.5 text-caption font-semibold text-warn"
                    }
                  >
                    {entry.status === "resolved" ? "Available" : "Not available yet"}
                  </span>
                </div>
                <div className="mt-2 flex flex-col gap-1.5 text-callout text-ink-muted">
                  {entry.prose.map((line, index) => (
                    <p key={index} className="text-pretty">
                      {line}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-8 text-callout text-ink-muted">
          <Link
            href="/help"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Read how the desk works
          </Link>{" "}
          or{" "}
          <Link
            href="/"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            start a comparison
          </Link>
          .
        </p>
        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
