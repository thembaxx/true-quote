import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { parseImpossible } from "@/lib/impossible-page";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata("/limits");

const explanations: Record<string, string> = {
  "network-list":
    "The tables do not include a current hospital network list. Confirm the hospital and procedure with your scheme before admission.",
  "cross-category-rank":
    "Medical aid, car cover and loans cover different needs. Compare options within each category, then review how they fit your budget.",
  "household-year":
    "Compare the combined cost of medical aid, cover and a loan using your household details.",
  "plan-year":
    "Compare premiums and estimated out-of-pocket costs using the care you expect over a year.",
  "live-rate-card":
    "Open the source on a medical comparison to see the published rate table and its effective date.",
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
      <JsonLd data={breadcrumbSchema([{ name: "Limits", path: "/limits" }])} />
      <PageHeader title="Limits" />
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
        <h1 className="text-balance text-title-1 font-semibold text-ink">
          What QuoteDesk cannot answer yet
        </h1>
        <p className="mt-4 text-pretty text-body text-ink-muted">
          See what the rate tables cover and where to check missing terms.
        </p>
        {entries.length === 0 ? (
          <p className="mt-6 text-body text-ink-muted">
            The limits list could not be read right now. Try another comparison, or come back later.
          </p>
        ) : (
          <div className="mt-8 space-y-8">
            {(["blocked", "resolved"] as const).map((status) => {
              const group = entries.filter((entry) => entry.status === status);
              if (!group.length) return null;
              return (
                <section key={status}>
                  <h2 className="text-title-2 font-semibold">
                    {status === "resolved" ? "Now available" : "Current limits"}
                  </h2>
                  <ul className="mt-4 space-y-5">
                    {group.map((entry) => (
                      <li key={entry.id} id={entry.id}>
                        <h3 className="text-title-3 font-semibold">{entry.title}</h3>
                        <p className="mt-1 max-w-prose text-body text-ink-muted">
                          {explanations[entry.id] ?? "See Help for the current comparison options."}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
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
            href="/app"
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
