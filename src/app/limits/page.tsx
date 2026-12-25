import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { parseImpossible } from "@/lib/impossible-page";
<<<<<<< HEAD
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata("/limits");
=======
import { SITE_LOCALE, SITE_NAME } from "@/lib/site";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "What QuoteDesk cannot answer yet",
  description:
    "Questions the desk cannot price honestly from dated rate tables, and what it can still do instead.",
  alternates: { canonical: "/limits" },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: "What QuoteDesk cannot answer yet: QuoteDesk",
    description:
      "Questions the desk cannot price honestly from dated rate tables, and what it can still do instead.",
    url: "/limits",
  },
  twitter: {
    card: "summary_large_image",
    title: "What QuoteDesk cannot answer yet: QuoteDesk",
    description:
      "Questions the desk cannot price honestly from dated rate tables, and what it can still do instead.",
  },
};
>>>>>>> 38c9b94e810ea4053f9ffce21f145407b3d28022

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
      <JsonLd data={breadcrumbSchema([{ name: "Limits", path: "/limits" }])} />
      <PageHeader title="Limits" />
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
        <h1 className="text-balance text-title-1 font-semibold text-ink">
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
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {entries.map((entry) => (
              <li key={entry.id} className="py-5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h2 className="text-title-3 font-semibold text-ink">{entry.title}</h2>
                  <span aria-hidden className="text-caption text-ink-subtle">
                    ·
                  </span>
                  <span
                    className={
                      entry.status === "resolved"
                        ? "text-caption font-semibold text-verify"
                        : "text-caption font-semibold text-warn"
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
