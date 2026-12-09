"use client";

import { useId, useState } from "react";
import { CaretRight, Check, Eye, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { dealDelay, spring } from "@/lib/motion";
import { useStreaming } from "@/components/streaming-context";
import { useFinePointer } from "@/lib/use-fine-pointer";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { useDeckCadence, useDeckRegistration } from "@/components/deck-context";
import { CATEGORY_SOURCE } from "@/lib/categories";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { CatchText } from "@/components/ui/CatchText";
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
 * every width (three clamped lines on phones with a fade and an inline
 * Read full catch expansion, whole in the detail sheet) and the charges
 * (excess, co-payments, fees) stay visible always, per AGENTS.md; only
 * cover shares, provenance and the highlight wait behind the footer's
 * View details button, which opens the one detail sheet where the
 * shortlist lives. The button is the real control at every width, so the
 * catch and figures stay selectable on desktop.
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
  const streaming = useStreaming();
  // Batch mounts (a finished turn deals in) stagger by rank; cards that
  // stream in one by one are cause and effect, so they never wait (plans/015,
  // plans/016 item 1).
  const arriveDelay = streaming || reduce ? 0 : dealDelay((rank ?? 1) - 1);
  // Desktop-only tactile lift: no hover transform on touch, where the swipe
  // deck owns the gesture (plans/016 item 6).
  const finePointer = useFinePointer();
  const [catchExpanded, setCatchExpanded] = useState(false);
  const catchId = useId();
  /** The phone clamp hides roughly everything past three lines; only then does the fade and the expand control earn their place. */
  const catchClamps = finePrintCatch.length > 160;
  // Like-for-like annual figure for the deck toggle (plans/017 item 12):
  // medical carries annualZar, insurance its annual premium. Credit cards
  // publish neither, so their sections never offer the toggle.
  const annualFigure = annualZar ?? annualPremiumZar;
  const cadenceMode = useDeckCadence();
  const showAnnual = cadenceMode === "annual" && annualFigure !== undefined;
  useDeckRegistration({
    productId,
    monthlyZar,
    finePrintCatch,
    provider,
    name,
    ...(annualFigure !== undefined ? { annualFigureZar: annualFigure } : {}),
  });
  // Phone decks are summary-only (globals.css hides `[data-card-more]`
  // under 40rem; the detail sheet carries those lines); wider surfaces
  // always show everything on the card.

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
  // The cover shares the phone card hides ride along to the sheet, so the
  // one details surface really does carry everything the card withheld.
  if (gpCoverPct !== undefined) detailRows.push({ label: "GP cover", value: `${gpCoverPct}%` });
  if (specialistCoverPct !== undefined)
    detailRows.push({ label: "Specialist cover", value: `${specialistCoverPct}%` });
  if (dayClinicCoverPct !== undefined)
    detailRows.push({ label: "Day clinic cover", value: `${dayClinicCoverPct}%` });
  if (admissionCoverPct !== undefined)
    detailRows.push({ label: "Hospital cover", value: `${admissionCoverPct}%` });
  if (chronicMedsCoverPct !== undefined)
    detailRows.push({ label: "Chronic meds cover", value: `${chronicMedsCoverPct}%` });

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
      layoutId={`offer-card-${productId}`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      whileHover={
        finePointer && !reduce ? { y: -2, transition: { ...spring.tactile, delay: 0 } } : undefined
      }
      transition={{ ...spring.gentle, delay: arriveDelay, layout: { ...spring.gentle } }}
      data-surface="card"
      data-deck-card=""
      data-catch-expanded={catchExpanded ? "true" : "false"}
      className="card-specular squircle relative flex h-full flex-col rounded-sheet border border-line/60 bg-shell px-4 py-4"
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
      </header>

      <div className="border-t border-line/70 py-4">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <div className="relative">
          <p id={catchId} data-catch className="mt-1.5 text-pretty text-callout text-ink">
            <CatchText text={finePrintCatch} />
          </p>
          {catchClamps && !catchExpanded && (
            <span
              aria-hidden
              className="catch-fade pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-shell to-transparent"
            />
          )}
        </div>
        {catchClamps && (
          <button
            type="button"
            onClick={() => setCatchExpanded((value) => !value)}
            aria-expanded={catchExpanded}
            aria-controls={catchId}
            aria-label={
              catchExpanded
                ? `Show less of the catch for ${provider} ${name}`
                : `Read full catch for ${provider} ${name}`
            }
            className="card-sheet-open mt-1.5 min-h-11 items-center gap-1 self-start rounded-control px-1 text-footnote font-semibold text-accent transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {catchExpanded ? "Show less" : "Read full catch"}
          </button>
        )}
      </div>

      <div className="border-t border-line/70 py-4">
        <MoneyPair
          primary={formatZar(showAnnual ? (annualFigure as number) : monthlyZar)}
          cadence={showAnnual ? "/ year" : "/ month"}
          caption={priceScopeNote(category).short}
        />
        {/* Structured costs lead at every width: excess, co-payments and
            fees are never behind the phone deck's View details button.
            Only cover shares, provenance and the highlight wait for the
            sheet on phones (all three are in it). */}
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

      <div className="mt-auto border-t border-line/70 pt-3">
        <button
          type="button"
          onClick={open}
          aria-label={`View details for ${provider} ${name} and shortlist`}
          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-control border border-edge bg-shell px-4 text-callout font-semibold text-ink transition-colors duration-short hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Eye aria-hidden className="size-4" />
          View details
          <CaretRight aria-hidden className="size-4" />
        </button>
      </div>
    </motion.article>
  );
}
