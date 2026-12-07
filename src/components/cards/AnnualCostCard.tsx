"use client";

import type { KeyboardEvent } from "react";
import { Check, SealCheck } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

const SOURCE: Record<QuoteCategory, string> = {
  medical: "2025 medical rate table",
  insurance: "2025 insurance rate table",
  credit: "2025 personal loan table",
};

/** One plan over twelve months: premiums plus the year's expected out-of-pocket gap. */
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
  badge,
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
  badge?: string;
}) {
  const { openOffer } = useOfferDetail();
  const featured = rank === 1;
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
      badge,
      basis: "Twelve months of premiums plus the expected out-of-pocket care gap.",
      source: SOURCE[category],
    });

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    open();
  };

  return (
    <Card
      as="article"
      role="button"
      tabIndex={0}
      aria-label={`View details for ${provider} ${name}`}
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
      onClick={open}
      onKeyDown={onKeyDown}
      className={`desk-pop group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-card border bg-surface p-4 transition-[border-color,box-shadow] duration-short ease-ui hover:border-edge hover:shadow-lift focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5 ${
        featured ? "border-accent/35" : "border-line"
      }`}
    >
      <header className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
          {provider}
        </p>
        {featured ? (
          <span
            aria-label={badge ?? "Best annual total"}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-verify"
          >
            <SealCheck aria-hidden className="size-3.5" weight="fill" />
            <span aria-hidden>Best</span>
          </span>
        ) : rank ? (
          <span aria-hidden className="font-mono text-[11px] tracking-[0.08em] text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>
      <h3 className="mt-1.5 line-clamp-2 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        {name}
      </h3>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 border-t border-line pt-3">
        <Figure value={formatZar(annualTotalZar)} size="figure" className="text-ink" />
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
          / year
        </span>
      </div>

      <div className="mt-3">
        <div aria-hidden className="flex h-0.5 overflow-hidden bg-warn-soft">
          <span className="h-full bg-accent-fill" style={{ width: `${premiumShare}%` }} />
          <span className="h-full bg-warn" style={{ width: `${100 - premiumShare}%` }} />
        </div>
        <p className="mt-1.5 text-caption leading-relaxed text-ink-subtle">
          Premiums {premiumShare}% · expected care {100 - premiumShare}%
        </p>
      </div>

      {highlight && (
        <p className="mt-3 flex gap-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <div className="mt-3">
        <Callout tone="catch" textClassName="line-clamp-2">
          {finePrintCatch}
        </Callout>
      </div>
    </Card>
  );
}
