"use client";

import { Check, Lock, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { PressButton } from "@/components/ui/PressButton";
import { resetSpotlight, trackSpotlight } from "@/components/ui/spotlight";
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
      onPointerMove={trackSpotlight}
      onPointerLeave={resetSpotlight}
      className={`card-lift group relative flex h-full flex-col gap-4 overflow-hidden rounded-[1.35rem] border bg-surface p-5 shadow-[0_1px_2px_rgb(22_21_15/0.04)] transition-[border-color,box-shadow,translate] duration-200 ease-ui hover:-translate-y-px hover:shadow-raised has-[:focus-visible]:border-accent/70 has-[:focus-visible]:shadow-raised ${
        featured ? "border-accent/30 hover:border-accent/50" : "border-line hover:border-accent/35"
      }`}
    >
      {featured && <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-accent/80" />}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5 text-ink-subtle">
            <span aria-hidden className="size-1 rounded-full bg-accent/60" />
            {CATEGORY_LABEL[category]}
          </p>
          <h3 className="mt-1.5 text-[1.25rem] font-semibold tracking-[-0.035em] text-ink">{name}</h3>
          <p className="mt-0.5 text-control text-ink-muted">{provider}</p>
        </div>
        {badge && (
          <span className="eyebrow mt-0.5 flex shrink-0 items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2 py-1 text-accent">
            <span aria-hidden className="size-1 rounded-full bg-accent" />
            {badge}
          </span>
        )}
      </header>

      <p className="figure flex flex-wrap items-baseline gap-x-2 whitespace-nowrap text-figure text-ink">
        {formatZar(annualTotalZar)}
        <span className="eyebrow font-normal tracking-[0.12em] text-ink-subtle">/ year &middot; indicative</span>
      </p>

      <dl className="grid gap-2 text-control">
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Premiums, twelve months</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualPremiumZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Expected out-of-pocket care</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualShortfallZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Monthly premium</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(monthlyPremiumZar)}</dd>
        </div>
      </dl>
      <p className="text-caption text-ink-subtle">
        Annual total is the first two lines added together. It is not a bound quote.
      </p>

      {highlight && (
        <p className="flex gap-2 text-body text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <FinePrintCallout text={finePrintCatch} />

      {blocked && (
        <p className="flex gap-2 text-control text-warn">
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
            {
              productId,
              category,
              provider,
              name,
              monthlyZar: monthlyPremiumZar,
              finePrintCatch,
              riskLabel: "Expected out-of-pocket care",
              riskZar: annualShortfallZar,
            },
            turnId ? { kind: "turn", turnId } : undefined,
          )
        }
        className="mt-auto after:absolute after:inset-0 after:content-['']"
      >
        <Lock
          aria-hidden
          className="size-4 transition-transform duration-200 ease-ui group-hover:-rotate-6"
        />
        Lock Quote
      </PressButton>
    </article>
  );
}
