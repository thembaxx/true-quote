"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, SealCheck } from "@phosphor-icons/react";
import { ProductComparisonCard } from "@/components/cards/ProductComparisonCard";
import { Segmented } from "@/components/ui/Segmented";
import { VerifiedScope } from "@/components/verify-context";
import { StreamingScope } from "@/components/streaming-context";
import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { CATEGORY_PROMPTS, PREVIEW_THREADS } from "@/lib/landing";
import type { QuoteCategory } from "@/components/quote-context";

type PreviewKey = "medical" | "car" | "credit";

interface PreviewCard {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch: string;
}

const OPTIONS = [
  { value: "medical" as const, label: "Medical aid" },
  { value: "car" as const, label: "Car cover" },
  { value: "credit" as const, label: "Loan" },
];

function build(key: PreviewKey): PreviewCard[] {
  if (key === "medical") {
    return searchMedical({ mainMemberAge: 40, children: 2, maxMonthlyBudgetZar: 3_500 }).options
      .slice(0, 2)
      .map((option) => ({
        productId: option.planId,
        category: "medical" as const,
        provider: option.scheme,
        name: option.plan,
        monthlyZar: option.monthlyPremiumZar,
        finePrintCatch: option.finePrintCatch,
      }));
  }
  if (key === "car") {
    return searchInsurance({ product: "car", sumInsuredZar: 380_000, ageYears: 31, maxMonthlyBudgetZar: 900 })
      .quotes.slice(0, 2)
      .map((quote) => ({
        productId: quote.planId,
        category: "insurance" as const,
        provider: quote.provider,
        name: quote.plan,
        monthlyZar: quote.monthlyPremiumZar,
        finePrintCatch: quote.finePrintCatch,
      }));
  }
  return searchCredit({ principalZar: 50_000, termMonths: 36 }).options
    .slice(0, 2)
    .map((option) => ({
      productId: option.offerId,
      category: "credit" as const,
      provider: option.lender,
      name: option.product,
      monthlyZar: option.monthlyTotalZar,
      finePrintCatch: option.finePrintCatch,
    }));
}

const PROMPT: Record<PreviewKey, string> = {
  medical: CATEGORY_PROMPTS.medical,
  car: CATEGORY_PROMPTS.car,
  credit: CATEGORY_PROMPTS.credit,
};

/** One real comparison, rendered with the same cards as the desk. */
export function ComparisonPreview() {
  const [key, setKey] = useState<PreviewKey>("medical");
  const cards = useMemo(() => build(key), [key]);
  const thread = PREVIEW_THREADS.find((item) => item.id === key);

  return (
    <section id="comparison" className="scroll-mt-20 border-b border-line">
      <div className="mx-auto grid w-full max-w-[77rem] grid-cols-1 gap-x-16 gap-y-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:gap-y-14 lg:py-28">
        <div className="lg:col-span-4">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            <span aria-hidden className="h-px w-6 bg-line-strong" />
            01 / A real comparison
          </p>
          <h2 className="mt-5 text-title-1 font-medium text-ink">
            The catch,
            <br />
            on <em className="italic">the card.</em>
          </h2>
          <p className="mt-5 max-w-[36ch] text-pretty text-body leading-relaxed text-ink-muted">
            Not after the PDF, not under a tooltip. Each card opens with the premium, then the
            clause that changes the decision.
          </p>

          <div className="mt-7 overflow-x-auto pb-1">
            <Segmented<PreviewKey>
              value={key}
              onValueChange={setKey}
              label="Preview a comparison"
              options={OPTIONS}
            />
          </div>

          <div className="mt-7">
            <Link
              href={`/quote?q=${encodeURIComponent(PROMPT[key])}`}
              className="group inline-flex min-h-11 items-center gap-2 border-b border-ink pb-1 text-callout font-semibold text-ink transition-colors duration-short hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              Run this comparison
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform duration-short group-hover:translate-x-0.5"
                weight="bold"
              />
            </Link>
          </div>

          <p className="mt-10 flex max-w-[38ch] items-start gap-2 border-t border-line pt-4 text-caption leading-relaxed text-ink-subtle">
            <SealCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-verify" weight="fill" />
            <span>{thread?.trace ?? "Every figure is re-derived from the 2025 rate table."}</span>
          </p>
        </div>

        <div className="lg:col-span-8">
          <VerifiedScope blocked={new Set()} turnId="landing-preview">
            <StreamingScope streaming={false}>
              <div key={key} className="grid gap-4 md:grid-cols-2 md:gap-5">
                {cards.map((card, index) => (
                  <ProductComparisonCard
                    key={card.productId}
                    {...card}
                    rank={index + 1}
                    compact
                    previewHref={`/quote?q=${encodeURIComponent(PROMPT[key])}`}
                  />
                ))}
              </div>
            </StreamingScope>
          </VerifiedScope>
          <p className="mt-4 text-caption leading-relaxed text-ink-subtle">
            Figures are for the example question, from the app&apos;s own 2025 rate tables.
          </p>
        </div>
      </div>
    </section>
  );
}
