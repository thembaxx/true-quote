"use client";

import { Check, Lock, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { PressButton } from "@/components/ui/PressButton";
import { FinePrintCallout } from "./FinePrintCallout";

const CATEGORY_LABEL: Record<QuoteCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal loan",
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
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(productId);
  const turnId = useTurnId();
  const featured = rank === undefined || rank === 1;

  return (
    <article
      className={`group relative flex h-full flex-col gap-4 overflow-hidden rounded-lg border bg-surface p-5 transition-[border-color,box-shadow,translate,scale] duration-200 ease-ui hover:-translate-y-px hover:shadow-raised has-[:active]:scale-[0.995] ${
        featured ? "border-accent/40 hover:border-accent/60" : "border-line hover:border-accent/40"
      }`}
    >
      {featured && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-ink-subtle">{CATEGORY_LABEL[category]}</p>
          <h3 className="mt-1.5 font-serif text-heading text-ink">{name}</h3>
          <p className="mt-0.5 text-meta text-ink-muted">{provider}</p>
        </div>
        {badge && (
          <span className="eyebrow mt-0.5 shrink-0 border border-accent/35 bg-accent-soft px-1.5 py-0.5 text-accent">
            {badge}
          </span>
        )}
      </header>

      <p className="figure text-figure text-ink">
        {formatZar(annualTotalZar)}
        <span className="eyebrow ml-2 font-normal tracking-[0.12em] text-ink-subtle">/ year</span>
      </p>

      <dl className="grid gap-2 text-meta">
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Twelve months of premiums</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualPremiumZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Expected out of pocket</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualShortfallZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Per month</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(monthlyPremiumZar)}</dd>
        </div>
      </dl>

      {highlight && (
        <p className="flex gap-2 text-body text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <FinePrintCallout text={finePrintCatch} />

      {blocked && (
        <p className="flex gap-2 text-meta text-warn">
          <WarningCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" weight="fill" />
          <span>The rate table does not back this year total, so the quote cannot be locked.</span>
        </p>
      )}

      {/* The ::after overlay makes the whole card a hit target for this one action. */}
      <PressButton
        variant={featured ? "primary" : "outline"}
        disabled={blocked}
        onClick={() =>
          openQuote(
            { productId, category, provider, name, monthlyZar: monthlyPremiumZar },
            turnId ? { kind: "turn", turnId } : undefined,
          )
        }
        className="mt-auto after:absolute after:inset-0 after:content-['']"
      >
        <Lock aria-hidden className="size-4" />
        Lock Quote
      </PressButton>
    </article>
  );
}
