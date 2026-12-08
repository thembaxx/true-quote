"use client";

import { ArrowUpRight, Check, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { CATEGORY_SOURCE } from "@/lib/categories";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { providerInitials } from "@/components/ui/ProviderMark";
import { priceScopeNote } from "@/lib/price-scope";

const BASIS: Record<QuoteCategory, string> = {
  medical: "Indicative monthly premium, before the scheme's rules and waiting periods.",
  insurance: "Indicative monthly premium, before the insurer's risk assessment.",
  credit: "Instalment, fees and credit life, before an affordability assessment.",
};

/**
 * One priced offer. The card is the summary; the whole surface opens the
 * detail drawer, where the full catch and the lock live.
 *
 * Phase-2 Link migration: a 48px provider tile (Link row atom) and the
 * catch directly under the header — before the figure, per AGENTS.md
 * ("before the flattering number"). The figure the engine priced is
 * unchanged; only its position on the card moved.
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
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
}) {
  const { openOffer } = useOfferDetail();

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
    });

  return (
    <article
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
          primary={formatZar(monthlyZar)}
          cadence="/ month"
          caption={priceScopeNote(category).short}
        />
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
