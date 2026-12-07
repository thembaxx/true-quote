"use client";

import type { KeyboardEvent } from "react";
import { ArrowUpRight, Check, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { cardPress, spring } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Figure } from "@/components/ui/Figure";
import { ProviderMark } from "@/components/ui/ProviderMark";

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
    <motion.article
      data-surface="card"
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
      onClick={open}
      onKeyDown={onKeyDown}
      whileHover={{ y: -3 }}
      whileTap={cardPress}
      transition={spring.tactile}
      className={`card-specular squircle group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-card border bg-surface p-5 transition-colors duration-short ease-ui hover:border-edge hover:bg-surface-raised focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        featured ? "border-accent/45 ring-1 ring-inset ring-accent/15" : "border-line"
      }`}
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-1.5 text-caption text-ink-subtle">
            <ProviderMark name={provider} className="size-5" />
            <span className="truncate">{provider}</span>
          </p>
          <h3 className="mt-2 line-clamp-2 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {name}
          </h3>
        </div>
        {featured ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-verify">
            <SealCheck aria-hidden className="size-3.5" weight="fill" />
            {badge ?? "Best match"}
          </span>
        ) : rank ? (
          <span aria-hidden className="font-mono text-[11px] tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-2.5 border-t border-line pt-4">
        <div className="flex items-baseline gap-2">
          <Figure value={formatZar(monthlyZar)} size="figure" className="text-ink" />
          <span className="font-mono text-[11px] text-ink-subtle">
            / month
          </span>
        </div>
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 text-ink-subtle opacity-60 transition-[transform,opacity,color] duration-short ease-ui group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100"
        />
      </div>

      {highlight && (
        <p className="mt-4 flex gap-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(highlight)}</span>
        </p>
      )}

      <div className="mt-auto pt-5">
        <div className="rounded-[10px] border border-warn/25 bg-warn-soft/45 px-3.5 py-2.5">
          <p className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold leading-none text-warn">
            <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
            The catch
          </p>
          <p className="mt-1.5 line-clamp-2 text-pretty text-[0.9375rem] leading-[1.48] text-ink">
            {keepMoneyTogether(finePrintCatch)}
          </p>
        </div>
      </div>
    </motion.article>
  );
}
