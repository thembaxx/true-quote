"use client";

import { useId, useState } from "react";
import { CaretRight, Check, Eye, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { useDeckRegistration } from "@/components/deck-context";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { CatchText } from "@/components/ui/CatchText";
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
 * transform only. The footer's View details button opens the detail
 * drawer at every width, so the card text stays selectable.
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
  const [catchExpanded, setCatchExpanded] = useState(false);
  const catchId = useId();
  const catchClamps = finePrintCatch.length > 160;
  useDeckRegistration({
    productId,
    monthlyZar: monthlyPremiumZar,
    finePrintCatch,
    provider,
    name,
    annualTotalZar,
  });
  // Phone decks are summary-only (globals.css hides `[data-card-more]`
  // under 40rem; the detail sheet carries those lines); wider surfaces
  // always show everything on the card.
  const total = Math.max(annualPremiumZar + annualShortfallZar, 1);
  const premiumShare = Math.round((annualPremiumZar / total) * 100);

  // The cover shares the phone card hides ride along to the sheet, so the
  // one details surface really does carry everything the card withheld.
  const coverRows: { label: string; value: string }[] = [];
  if (gpCoverPct !== undefined) coverRows.push({ label: "GP cover", value: `${gpCoverPct}%` });
  if (specialistCoverPct !== undefined)
    coverRows.push({ label: "Specialist cover", value: `${specialistCoverPct}%` });
  if (dayClinicCoverPct !== undefined)
    coverRows.push({ label: "Day clinic cover", value: `${dayClinicCoverPct}%` });
  if (admissionCoverPct !== undefined)
    coverRows.push({ label: "Hospital cover", value: `${admissionCoverPct}%` });
  if (chronicMedsCoverPct !== undefined)
    coverRows.push({ label: "Chronic meds cover", value: `${chronicMedsCoverPct}%` });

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
      ...(coverRows.length > 0 ? { rows: coverRows } : {}),
    });

  return (
    <motion.article
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      data-surface="card"
      data-deck-card=""
      data-catch-expanded={catchExpanded ? "true" : "false"}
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
          primary={formatZar(annualTotalZar)}
          cadence="/ year"
          secondary={formatZar(monthlyPremiumZar)}
          secondaryLabel="premium / month"
        />
        {/* The premium/care split and the structured costs lead at every
            width; only cover shares, provenance and the highlight wait for
            the sheet on phones (all three are in it). */}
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
          <p className="mt-2 text-footnote tabular-nums text-ink-subtle">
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
