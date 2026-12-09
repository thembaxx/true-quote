"use client";

import { useState } from "react";
import { CaretDown, CaretRight, CaretUp, Check, Eye, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { spring } from "@/lib/motion";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { CATEGORY_SOURCE } from "@/lib/categories";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { priceScopeNote } from "@/lib/price-scope";
import {
  AttributeRows,
  CoverLine,
  ProvenanceLine,
  WithinBudgetPill,
} from "@/components/cards/CardExtras";

const BASIS: Record<QuoteCategory, string> = {
  medical: "Indicative monthly premium, before the scheme's rules and waiting periods.",
  insurance: "Indicative monthly premium, before the insurer's risk assessment.",
  credit: "Instalment, fees and credit life, before an affordability assessment.",
};

/**
 * One priced offer as a shell card: a white surface on the grey desk with
 * typographic sections stacked inside it — the provider row first, then
 * the catch, then the figure and its structured costs. Sections separate
 * by spacing and a hairline, never by nested wells. The catch leads at
 * every width (three clamped lines on phones until the card expands) and
 * the charges (excess, co-payments, fees) stay visible always, per
 * AGENTS.md; only cover shares, provenance and the highlight wait behind
 * the phone deck's Show details toggle. The whole card is the one action
 * (a stretched button) on wide surfaces: it opens the detail drawer, where
 * the lock lives.
 */
export function ProductComparisonCard({
  productId,
  category,
  provider,
  name,
  monthlyZar,
  highlight,
  finePrintCatch,
  rank,
  withinBudget,
  tier,
  excessZar,
  annualPremiumZar,
  annualZar,
  totalCostZar,
  annualRatePct,
  monthlyInstalmentZar,
  monthlyServiceFeeZar,
  monthlyCreditLifeZar,
  initiationFeeZar,
  lateJoinerPenaltyPct,
  lateJoinerPenaltyZar,
  totalRepayableZar,
  monthsToSettle,
  monthlyFeeZar,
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
  monthlyZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
  withinBudget?: boolean;
  tier?: "hospital-only" | "saver" | "comprehensive";
  excessZar?: number;
  annualPremiumZar?: number;
  annualZar?: number;
  totalCostZar?: number;
  annualRatePct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  initiationFeeZar?: number;
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  totalRepayableZar?: number;
  monthsToSettle?: number;
  monthlyFeeZar?: number;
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

  const detailRows: { label: string; value: string }[] = [];
  if (excessZar !== undefined)
    detailRows.push({ label: "Excess per claim", value: formatZar(excessZar) });
  if (annualPremiumZar !== undefined)
    detailRows.push({ label: "Annual premium", value: formatZar(annualPremiumZar) });
  if (annualZar !== undefined)
    detailRows.push({ label: "Over a year", value: formatZar(annualZar) });
  if (annualRatePct !== undefined)
    detailRows.push({ label: "Interest rate a year", value: `${annualRatePct}%` });
  if (monthlyServiceFeeZar !== undefined)
    detailRows.push({ label: "Service fee a month", value: formatZar(monthlyServiceFeeZar) });
  if (monthlyCreditLifeZar !== undefined)
    detailRows.push({ label: "Credit life a month", value: formatZar(monthlyCreditLifeZar) });
  if (initiationFeeZar !== undefined)
    detailRows.push({ label: "Initiation fee once-off", value: formatZar(initiationFeeZar) });
  if (lateJoinerPenaltyZar !== undefined && lateJoinerPenaltyZar > 0)
    detailRows.push({
      label: "Late-joiner penalty a month",
      value: formatZar(lateJoinerPenaltyZar),
    });
  if (totalCostZar !== undefined)
    detailRows.push({ label: "Cost of credit", value: formatZar(totalCostZar) });

  const open = () =>
    openOffer({
      productId,
      category,
      provider,
      name,
      monthlyZar,
      finePrintCatch,
      highlight,
      rank,
      basis: BASIS[category],
      source: CATEGORY_SOURCE[category],
      ...(detailRows.length > 0 ? { rows: detailRows } : {}),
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
        monthlyZar,
        finePrintCatch,
        rank,
      })}
      className="squircle relative flex h-full flex-col rounded-sheet border border-line/60 bg-shell px-4 py-4 shadow-link-widget"
    >
      <header className="flex items-center gap-3.5 pb-4">
        <ProviderTile name={provider} size="lg" layoutId={`offer-tile-${productId}`} />
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-callout font-semibold leading-snug text-ink">
            <span className="block break-words hyphens-auto">{provider}</span>
            <span className="block break-words hyphens-auto text-footnote font-normal text-ink-muted">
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
        <p data-catch className="mt-1.5 text-pretty text-callout text-ink">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>

      <div className="border-t border-line/70 py-4">
        <MoneyPair
          primary={formatZar(monthlyZar)}
          cadence="/ month"
          caption={priceScopeNote(category).short}
        />
        {/* Structured costs lead at every width: excess, co-payments and
            fees are never behind the phone deck's toggle. Only cover
            shares, provenance and the highlight collapse. */}
        <AttributeRows
          attributes={{
            tier,
            excessZar,
            annualPremiumZar,
            annualZar,
            totalCostZar,
            annualRatePct,
            monthlyInstalmentZar,
            monthlyServiceFeeZar,
            monthlyCreditLifeZar,
            initiationFeeZar,
            lateJoinerPenaltyZar,
            lateJoinerPenaltyPct,
            totalRepayableZar,
            monthsToSettle,
            monthlyFeeZar,
            gpCopayZar,
            specialistCopayZar,
            admissionCopayZar,
            dayToDayNote,
            waitingPeriodNote,
          }}
        />
        <WithinBudgetPill withinBudget={withinBudget} />
        <div data-card-more>
          <div className="mt-2.5 flex flex-col gap-1">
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
            <p className="mt-3 flex gap-2 border-t border-line/70 pt-3 text-footnote text-ink-muted">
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
          className="card-expand-toggle min-h-11 flex-1 items-center gap-2.5 rounded-control text-left text-callout font-medium text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
          className="card-sheet-open min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-callout font-semibold text-accent transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
