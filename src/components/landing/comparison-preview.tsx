"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, SealCheck } from "@phosphor-icons/react";
import { Brand, Tru } from "@/components/brand";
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
  { value: "medical" as const, label: "Medical" },
  { value: "car" as const, label: "Car" },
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

const USER: Record<PreviewKey, string> = {
  medical: "Medical aid for me and two kids. Around R3 500 a month.",
  car: "Insure a R380 000 car. I'm 31 in Cape Town.",
  credit: "R50 000 over 36 months. What does it really cost?",
};

const ANSWER: Record<PreviewKey, string> = {
  medical: "Two plans fit. Read the day-to-day gap before the price sells you.",
  car: "Cheaper is not automatically better: the excess moves more than the premium.",
  credit: "The instalment is not the whole story. Fees and credit life sit on top.",
};

/**
 * One real comparison, rendered with the same card components as the desk.
 * The switch changes the question, not a screenshot.
 */
export function ComparisonPreview() {
  const [key, setKey] = useState<PreviewKey>("medical");
  const cards = useMemo(() => build(key), [key]);
  const thread = PREVIEW_THREADS.find((item) => item.id === key);

  return (
    <section id="comparison" className="scroll-mt-24 border-t border-line py-14 sm:py-20">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-start lg:gap-14">
        <div className="min-w-0 max-w-[480px] lg:sticky lg:top-24 lg:pt-5">
          <p className="font-mono text-micro uppercase text-accent">A real comparison</p>
          <h2 className="mt-2 text-balance text-title-1 font-semibold text-ink">
            The catch is not in the fine print. It is the card.
          </h2>
          <p className="mt-3 text-pretty text-body leading-relaxed text-ink-muted">
            Every option carries its premium, the clause that changes the decision, and a source line.
            Switch the question and the cards come from the same engines the desk uses.
          </p>

          <div className="mt-5">
            <Segmented<PreviewKey>
              value={key}
              onValueChange={setKey}
              label="Preview a comparison"
              options={OPTIONS}
            />
          </div>

          <p className="mt-4 max-w-[46ch] text-footnote leading-relaxed text-ink-subtle">
            The figures are indicative 2025 rate rows for the example question. They are re-derived
            on the device and again on the server before any quote can be locked.
          </p>

          <Link
            href={`/quote?q=${encodeURIComponent(PROMPT[key])}`}
            className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent-fill px-5 text-callout font-semibold text-on-accent shadow-rest transition-[filter] duration-short hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Run this comparison
            <ArrowUpRight aria-hidden className="size-4" weight="bold" />
          </Link>
        </div>

        <div className="mx-auto w-full max-w-[440px] rounded-[2rem] border border-line bg-canvas-deep/50 p-2 shadow-lift lg:mt-5">
          <div className="mx-auto w-full max-w-[400px] overflow-hidden rounded-[1.4rem] border border-line bg-canvas">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Brand />
              </div>
              <span className="rounded-full border border-line bg-muted px-2.5 py-1 font-mono text-micro uppercase text-ink-subtle">
                Example
              </span>
            </div>

            <div className="flex flex-col gap-4 px-4 py-5">
              <div className="flex justify-end">
                <p className="max-w-[86%] rounded-[1.15rem] rounded-br-sm bg-muted px-3.5 py-2.5 text-callout leading-relaxed text-ink">
                  {USER[key]}
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <Tru className="mt-0.5 size-8 shrink-0" />
                <p className="max-w-[58ch] text-callout leading-relaxed text-ink">{ANSWER[key]}</p>
              </div>

              <VerifiedScope blocked={new Set()} turnId="landing-preview">
                <StreamingScope streaming={false}>
                  <div className="flex flex-col gap-3">
                    {cards.map((card, index) => (
                      <ProductComparisonCard
                        key={card.productId}
                        {...card}
                        rank={index + 1}
                        previewHref={`/quote?q=${encodeURIComponent(PROMPT[key])}`}
                      />
                    ))}
                  </div>
                </StreamingScope>
              </VerifiedScope>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-verify/30 bg-verify-soft/60 px-3 text-footnote text-ink">
                  <SealCheck aria-hidden className="size-4 text-verify" weight="fill" />
                  Checked · {thread?.trace ?? "re-derived from the rate table"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
