"use client";

import { useState } from "react";
import { CaretDown, CaretRight, CaretUp, Check, Eye, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CATEGORY_SOURCE } from "@/lib/categories";
import {
  AttributeRows,
  CoverLine,
  ProvenanceLine,
  WithinBudgetPill,
} from "@/components/cards/CardExtras";

/**
 * One plan over twelve months: premiums plus the year's expected
 * out-of-pocket gap. Same shell grammar as ProductComparisonCard — white
 * packet, inset rows, catch before the annual figure. The breakdown bar
 * splits that figure into its premium and care-gap shares; it moves by
 * transform only. The whole card opens the detail drawer.
 */
export function AnnualCostCard({
  productId,
  category,
  provider,
  name,
  monthlyPremiumZar,
  annualPremiumZar,
  annualShortfallZar,
  annualTotalZar,
  highlight,
  finePrintCatch,
  rank,
  withinBudget,
  tier,
  lateJoinerPenaltyPct,
  lateJoinerPenaltyZar,
  gpCopayZar,
  specialistCopayZar,
  admissionCopayZar,
  dayToDayNote,
  waitingPeriodNote,
  gpCoverPct,
  specialistCoverPct,
  dayClinicCoverPct,
  admissionCoverPct,
  chronicMedsCoverPct,
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyPremiumZar: number;
  annualPremiumZar: number;
  annualShortfallZar: number;
  annualTotalZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
  withinBudget?: boolean;
  tier?: "hospital-only" | "saver" | "comprehensive";
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
}) {
  const { openOffer } = useOfferDetail();
  const reduce = useReducedMotion();
  // Phone decks start compact (globals.css hides `[data-card-more]` under
  // 40rem until expanded); wider surfaces always show everything.
  const [expanded, setExpanded] = useState(false);
  const total = Math.max(annualPremiumZar + annualShortfallZar, 1);
  const premiumShare = Math.round((annualPremiumZar / total) * 100);

  const open = () =>
    openOffer({
      productId,
      category,
      provider,
      name,
      monthlyZar: monthlyPremiumZar,
      annualPremiumZar,
      annualShortfallZar,
      annualTotalZar,
      highlight,
      finePrintCatch,
      rank,
      basis: "Twelve months of premiums plus the expected out-of-pocket care gap.",
      source: CATEGORY_SOURCE[category],
    });

  return (
    <motion.article
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      data-expanded={expanded ? "true" : undefined}
      data-surface="card"
      data-card-row={JSON.stringify({
        productId,
        category,
        provider,
        name,
        monthlyZar: monthlyPremiumZar,
        finePrintCatch,
        rank,
        annualTotalZar,
      })}
      className="squircle relative flex h-full flex-col rounded-sheet border border-line/60 bg-shell px-4 py-4 shadow-link-widget"
    >
      <header className="flex items-center gap-3.5 pb-4">
        <ProviderTile name={provider} size="lg" layoutId={`offer-tile-${productId}`} />
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-callout font-semibold leading-snug tracking-[-0.01em] text-ink max-sm:text-footnote">
            <span className="block break-words">{provider}</span>
            <span className="block break-words hyphens-auto text-footnote font-normal leading-snug text-ink-muted max-sm:text-caption">
              {name}
            </span>
          </h3>
        </div>
        {rank ? (
          <span aria-hidden className="shrink-0 text-caption tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
        <CaretRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
      </header>

      <div className="border-t border-line/70 py-4">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 line-clamp-2 text-pretty text-callout leading-[1.48] text-ink max-sm:text-footnote">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>

      <div className="border-t border-line/70 py-4">
        <MoneyPair
          primary={formatZar(annualTotalZar)}
          cadence="/ year"
          secondary={formatZar(monthlyPremiumZar)}
          secondaryLabel="premium / month"
        />
        <div data-card-more>
          <div className="mt-3.5">
            <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-warn-soft">
              <motion.span
                className="h-full bg-accent-fill"
                style={{ width: `${premiumShare}%`, transformOrigin: "left" }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={spring.gentle}
              />
              <motion.span
                className="h-full bg-warn"
                style={{ width: `${100 - premiumShare}%`, transformOrigin: "left" }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ ...spring.gentle, delay: 0.06 }}
              />
            </div>
            <p className="mt-2 text-footnote tabular-nums leading-relaxed text-ink-subtle max-sm:text-caption">
              Premiums {premiumShare}% · expected care {100 - premiumShare}%
            </p>
          </div>
          <AttributeRows
            attributes={{
              tier,
              lateJoinerPenaltyZar,
              lateJoinerPenaltyPct,
              gpCopayZar,
              specialistCopayZar,
              admissionCopayZar,
              dayToDayNote,
              waitingPeriodNote,
            }}
          />
          <div className="mt-2.5 flex flex-col gap-1">
            <WithinBudgetPill withinBudget={withinBudget} />
            <CoverLine
              cover={{
                gpCoverPct,
                specialistCoverPct,
                dayClinicCoverPct,
                admissionCoverPct,
                chronicMedsCoverPct,
              }}
            />
            <ProvenanceLine productId={productId} />
          </div>
          {highlight && (
            <p className="mt-3 flex gap-2 border-t border-line/70 pt-3 text-footnote leading-relaxed text-ink-muted max-sm:text-caption">
              <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
              <span>{keepMoneyTogether(highlight)}</span>
            </p>
          )}
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-3">
        <span aria-hidden className="card-desktop-footer flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xs bg-shell text-ink-subtle">
            <Eye className="size-4" />
          </span>
          <span className="text-callout font-medium text-ink">View details</span>
        </span>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Show less" : "Show all details"} for ${provider} ${name}`}
          onClick={() => setExpanded((value) => !value)}
          className="card-expand-toggle min-h-11 flex-1 items-center gap-2.5 rounded-control text-left text-callout font-medium text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:text-footnote"
        >
          {!expanded && (
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-xs bg-shell text-ink-subtle"
            >
              <Eye className="size-4" />
            </span>
          )}
          <span className="whitespace-nowrap">{expanded ? "Show less" : "Show details"}</span>
          {expanded ? (
            <CaretUp aria-hidden className="size-4 shrink-0 text-ink-subtle" />
          ) : (
            <CaretDown aria-hidden className="ml-auto size-4 shrink-0 text-ink-subtle" />
          )}
        </button>
        <button
          type="button"
          onClick={open}
          aria-label={`View details for ${provider} ${name} and shortlist`}
          className="card-sheet-open min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-callout font-semibold text-accent transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:text-footnote"
        >
          View details
          <CaretRight aria-hidden className="size-4" />
        </button>
        <CaretRight aria-hidden className="card-desktop-footer size-4 shrink-0 text-ink-subtle" />
      </div>

      <button
        type="button"
        onClick={open}
        aria-label={`View details for ${provider} ${name}`}
        className="card-stretched-open absolute inset-0 z-10 cursor-pointer rounded-sheet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="sr-only">View details for the full catch and lock</span>
      </button>
    </motion.article>
  );
}
