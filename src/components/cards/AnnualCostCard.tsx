"use client";

import { ArrowUpRight, Check, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { providerInitials } from "@/components/ui/ProviderMark";
import { CATEGORY_SOURCE } from "@/lib/categories";

/**
 * One plan over twelve months: premiums plus the year's expected out-of-pocket gap.
 *
 * Same grammar as ProductComparisonCard (Link row atom, phase 2): a 48px
 * provider tile and the catch directly under the header, before the
 * flattering annual figure. The breakdown bar splits that figure into its
 * premium and care-gap shares; it moves by transform only.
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
}) {
  const { openOffer } = useOfferDetail();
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
    <article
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
      className="card-specular squircle relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface p-card sm:p-card-md"
    >
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className="grid size-12 shrink-0 place-items-center rounded-card-sm bg-brand-900 text-[15px] font-semibold tracking-[-0.02em] text-brand-200"
          >
            {providerInitials(provider)}
          </span>
          <div className="min-w-0">
            <p className="break-words text-caption text-ink-subtle">{provider}</p>
            <h3 className="mt-1 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
              {name}
            </h3>
          </div>
        </div>
        {rank ? (
          <span aria-hidden className="text-caption tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>

      <div className="mt-4 border-l-2 border-warn/40 pl-3">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 text-pretty text-callout leading-[1.48] text-ink">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-x-2.5 border-t border-line pt-4">
        <MoneyPair
          primary={formatZar(annualTotalZar)}
          cadence="/ year"
          secondary={formatZar(monthlyPremiumZar)}
          secondaryLabel="premium / month"
        />
      </div>

      <div className="mt-4">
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

      {highlight && (
        <p className="mt-4 flex gap-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(highlight)}</span>
        </p>
      )}

      <div className="mt-auto pt-5">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={open}
            className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-caption font-medium text-accent transition-colors duration-short hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            View details
            <ArrowUpRight aria-hidden className="size-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
