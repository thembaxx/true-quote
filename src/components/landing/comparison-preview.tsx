"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, SealCheck } from "@phosphor-icons/react";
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
    <section id="comparison" className="scroll-mt-24 border-t border-line py-16 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-[720px]">
            <p className="font-mono text-micro uppercase tracking-[0.14em] text-accent">
              A real comparison
            </p>
            <h2 className="mt-3 text-balance text-title-1 font-semibold text-ink">
              The catch, on <em className="italic text-accent">the card.</em>
            </h2>
            <p className="mt-4 max-w-[62ch] text-pretty text-body leading-relaxed text-ink-muted">
              Not after the PDF, not under a tooltip. Each card opens with the premium, then the
              clause that changes the decision — drawn from the same engines as the desk.
            </p>
          </div>
          <div className="overflow-x-auto pb-1">
            <Segmented<PreviewKey>
              value={key}
              onValueChange={setKey}
              label="Preview a comparison"
              options={OPTIONS}
            />
          </div>
        </div>

        <VerifiedScope blocked={new Set()} turnId="landing-preview">
          <StreamingScope streaming={false}>
            <div key={key} className="mt-8 grid gap-4 md:grid-cols-2">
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

        <div className="mt-6 flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex max-w-[62ch] items-start gap-2 text-caption leading-relaxed text-ink-muted">
            <SealCheck aria-hidden className="mt-px size-4 shrink-0 text-verify" weight="fill" />
            <span>
              {thread?.trace ?? "Every figure is re-derived from the 2025 rate table."} Figures
              shown are for the example question.
            </span>
          </p>
          <Link
            href={`/quote?q=${encodeURIComponent(PROMPT[key])}`}
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full bg-accent-fill px-5 text-footnote font-semibold text-on-accent shadow-rest transition-[filter,transform] duration-short hover:-translate-y-0.5 hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:self-auto"
          >
            Run this comparison
            <ArrowUpRight
              aria-hidden
              className="size-4 transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              weight="bold"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
