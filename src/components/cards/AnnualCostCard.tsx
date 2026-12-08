"use client";

import { CaretRight, Check, Eye, WarningCircle } from "@phosphor-icons/react";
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
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(6px)" }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={spring.gentle}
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
      className="squircle relative flex h-full flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-3 shadow-link-widget"
    >
      <header className="flex items-center gap-3.5 rounded-row bg-inset px-4 py-3.5">
        <ProviderTile name={provider} size="lg" layoutId={`offer-tile-${productId}`} />
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-callout font-semibold leading-snug tracking-[-0.01em] text-ink">
            <span className="block break-words">{provider}</span>
            <span className="block break-words text-footnote font-normal leading-snug text-ink-muted">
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

      <div className="rounded-row bg-inset px-4 py-3.5">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 text-pretty text-callout leading-[1.48] text-ink">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>

      <div className="rounded-row bg-inset px-4 py-3.5">
        <MoneyPair
          primary={formatZar(annualTotalZar)}
          cadence="/ year"
          secondary={formatZar(monthlyPremiumZar)}
          secondaryLabel="premium / month"
        />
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
          <p className="mt-2 text-caption tabular-nums leading-relaxed text-ink-subtle">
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
          <p className="mt-3 flex gap-2 border-t border-line/70 pt-3 text-footnote leading-relaxed text-ink-muted">
            <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
            <span>{keepMoneyTogether(highlight)}</span>
          </p>
        )}
      </div>

      <div
        aria-hidden
        className="mt-auto flex min-h-11 items-center justify-between rounded-row bg-inset px-4"
      >
        <span className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xs bg-shell text-ink-subtle">
            <Eye className="size-4" />
          </span>
          <span className="text-callout font-medium text-ink">View details</span>
        </span>
        <CaretRight className="size-4 text-ink-subtle" />
      </div>

      <button
        type="button"
        onClick={open}
        aria-label={`View details for ${provider} ${name}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-sheet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="sr-only">View details for the full catch and lock</span>
      </button>
    </motion.article>
  );
}
