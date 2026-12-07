"use client";

import type { KeyboardEvent } from "react";
import { ArrowUpRight, Check, SealCheck } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { cardPress, spring } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { ProviderMark } from "@/components/ui/ProviderMark";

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
        monthlyZar: monthlyPremiumZar,
        finePrintCatch,
        rank,
        annualTotalZar,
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
      <header className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-1.5 text-caption text-ink-subtle">
          <ProviderMark name={provider} className="size-5" />
          <span className="truncate">{provider}</span>
        </p>
        {featured ? (
          <span
            aria-label={badge ?? "Best annual total"}
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-verify"
          >
            <SealCheck aria-hidden className="size-3.5" weight="fill" />
            <span aria-hidden>Best</span>
          </span>
        ) : rank ? (
          <span aria-hidden className="font-mono text-[11px] tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>
      <h3 className="mt-1.5 line-clamp-2 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        {name}
      </h3>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-2.5 border-t border-line pt-4">
        <div className="flex items-baseline gap-2">
          <Figure value={formatZar(annualTotalZar)} size="figure" className="text-ink" />
          <span className="font-mono text-[11px] text-ink-subtle">
            / year
          </span>
        </div>
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 text-ink-subtle opacity-60 transition-[transform,opacity,color] duration-short ease-ui group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink group-hover:opacity-100"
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
          <span>{highlight}</span>
        </p>
      )}

      <div className="mt-auto pt-5">
        <Callout tone="catch" textClassName="line-clamp-2">
          {finePrintCatch}
        </Callout>
      </div>
    </motion.article>
  );
}
