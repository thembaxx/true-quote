"use client";

import { Check, Lock } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { PressButton } from "@/components/ui/PressButton";
import { FinePrintCallout } from "./FinePrintCallout";

const CATEGORY_LABEL: Record<QuoteCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal loan",
};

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
  const { openQuote } = useQuote();

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-subtle">
            {rank ? `#${rank} ` : ""}
            {CATEGORY_LABEL[category]}
          </p>
          <h3 className="break-words text-base font-semibold text-ink">{name}</h3>
          <p className="text-sm text-ink-subtle">{provider}</p>
        </div>
        {badge && <span className="shrink-0 text-xs font-semibold text-accent">{badge}</span>}
      </header>

      <p className="text-2xl font-semibold tabular-nums text-ink">
        {formatZar(monthlyZar)}
        <span className="ml-1 text-sm font-normal text-ink-subtle">/ month</span>
      </p>

      {highlight && (
        <p className="flex gap-2 text-sm text-ink-muted">
          <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <FinePrintCallout text={finePrintCatch} />

      <PressButton
        variant="outline"
        onClick={() => openQuote({ productId, category, provider, name, monthlyZar })}
        className="mt-auto"
      >
        <Lock aria-hidden className="size-4" />
        Lock Quote
      </PressButton>
    </article>
  );
}
