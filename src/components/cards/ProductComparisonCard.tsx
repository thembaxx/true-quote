"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { Check, SealCheck } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

const BASIS: Record<QuoteCategory, string> = {
  medical: "Indicative monthly premium, before the scheme's rules and waiting periods.",
  insurance: "Indicative monthly premium, before the insurer's risk assessment.",
  credit: "Instalment, fees and credit life, before an affordability assessment.",
};

const SOURCE: Record<QuoteCategory, string> = {
  medical: "2025 medical rate table",
  insurance: "2025 insurance rate table",
  credit: "2025 personal loan table",
};

/**
 * One priced offer. The card is the summary; the whole surface opens the
 * detail drawer, where the full catch and the lock live.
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
  badge,
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
  badge?: string;
}) {
  const { openOffer } = useOfferDetail();
  // Only the option the engine ranked first gets the quiet seal.
  const featured = rank === 1;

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
      badge,
      basis: BASIS[category],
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
        monthlyZar,
        finePrintCatch,
        rank,
      })}
      style={{ "--i": Math.max(0, (rank ?? 1) - 1) } as CSSProperties}
      onClick={open}
      onKeyDown={onKeyDown}
      className={`desk-pop group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-card border bg-surface p-4 transition-[border-color,box-shadow] duration-short ease-ui hover:border-edge hover:shadow-lift focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5 ${
        featured ? "border-accent/35" : "border-line"
      }`}
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
            {provider}
          </p>
          <h3 className="mt-2 line-clamp-2 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {name}
          </h3>
        </div>
        {featured ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-verify">
            <SealCheck aria-hidden className="size-3.5" weight="fill" />
            {badge ?? "Best match"}
          </span>
        ) : rank ? (
          <span aria-hidden className="font-mono text-[11px] tracking-[0.08em] text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 border-t border-line pt-3">
        <Figure value={formatZar(monthlyZar)} size="figure" className="text-ink" />
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
          / month
        </span>
      </div>

      {highlight && (
        <p className="mt-2.5 flex gap-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{keepMoneyTogether(highlight)}</span>
        </p>
      )}

      <div className="mt-4 border-l-2 border-warn pl-3">
        <p className="font-mono text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-warn">
          The catch
        </p>
        <p className="mt-1.5 line-clamp-2 text-pretty text-[1rem] leading-[1.5] text-ink">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>
    </Card>
  );
}
