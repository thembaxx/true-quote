"use client";

import { CaretRight, Check, Eye, WarningCircle } from "@phosphor-icons/react";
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

const BASIS: Record<QuoteCategory, string> = {
  medical: "Indicative monthly premium, before the scheme's rules and waiting periods.",
  insurance: "Indicative monthly premium, before the insurer's risk assessment.",
  credit: "Instalment, fees and credit life, before an affordability assessment.",
};

/**
 * One priced offer as a shell card: a white packet on the grey desk with
 * inset rows stacked inside it — the provider row first, then the catch,
 * then the figure. The catch sits before the flattering number, per
 * AGENTS.md. The whole card is the one action (a stretched button): it
 * opens the detail drawer, where the full catch and the lock live.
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
  const reduce = useReducedMotion();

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
        monthlyZar,
        finePrintCatch,
        rank,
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
          primary={formatZar(monthlyZar)}
          cadence="/ month"
          caption={priceScopeNote(category).short}
        />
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
