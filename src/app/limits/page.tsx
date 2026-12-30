import type { Metadata } from "next";
import { RelatedPages } from "@/components/RelatedPages";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CreditLine } from "@/components/CreditLine";
import { breadcrumbSchema, JsonLd } from "@/components/JsonLd";
import { PageHeader } from "@/components/PageHeader";
import { limitExplanations, parseImpossible } from "@/lib/impossible-page";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata("/limits");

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
      <main className="mx-auto w-full max-w-[48rem] px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-6 max-[23rem]:px-3 sm:px-6 sm:pt-10">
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
                          {limitExplanations[entry.id] ??
                            "See Help for the current comparison options."}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
        <RelatedPages pages={["/app", "/help"]} />
        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
