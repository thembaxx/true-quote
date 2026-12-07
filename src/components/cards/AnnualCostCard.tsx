"use client";

import { Check, Lock, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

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
  const featured = rank === 1;
  const total = Math.max(annualPremiumZar + annualShortfallZar, 1);
  const premiumShare = Math.round((annualPremiumZar / total) * 100);

  const open = () =>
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
    );

  return (
    <Card
      as="article"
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
      onClick={blocked ? undefined : open}
      className={`desk-pop group relative flex h-full flex-col overflow-hidden rounded-card border bg-surface p-5 transition-[border-color,box-shadow] duration-short ease-ui hover:border-edge hover:shadow-lift has-[:focus-visible]:border-accent sm:p-6 ${
        featured ? "border-accent/35" : "border-line"
      } ${blocked ? "" : "cursor-pointer"}`}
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
      <h3 className="mt-2 font-sans text-[1.375rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        {name}
      </h3>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-2.5 border-t border-line pt-4">
        <Figure value={formatZar(annualTotalZar)} size="figure" className="text-ink" />
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
          / year · indicative
        </span>
      </div>

      <div className="mt-4">
        <div aria-hidden className="flex h-0.5 overflow-hidden bg-warn-soft">
          <span className="h-full bg-accent-fill" style={{ width: `${premiumShare}%` }} />
          <span className="h-full bg-warn" style={{ width: `${100 - premiumShare}%` }} />
        </div>
        <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
          Premiums are {premiumShare}% of the annual total; expected out-of-pocket care is{" "}
          {100 - premiumShare}%. Benchmarked, not a bill.
        </p>
      </div>

      <dl className="mt-5 grid gap-2 border-t border-line pt-3.5 text-callout">
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Annual premiums</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualPremiumZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Out-of-pocket</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(annualShortfallZar)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-ink-muted">Monthly premium</dt>
          <span aria-hidden className="leader" />
          <dd className="figure text-ink">{formatZar(monthlyPremiumZar)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-caption leading-relaxed text-ink-subtle">
        Annual total is the first two lines added together. It is not a bound quote.
      </p>

      {highlight && (
        <p className="mt-4 flex gap-2 text-callout leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <div className="mt-4">
        <Callout tone="catch">{finePrintCatch}</Callout>
      </div>

      {blocked ? (
        <p className="mt-auto flex items-start gap-2 border-t border-warn/25 pt-3 text-footnote text-ink">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
          <span>The rate table does not back this annual total, so the quote cannot be locked.</span>
        </p>
      ) : (
        <footer className="mt-auto flex flex-col border-t border-line pt-3">
          <Button
            size="sm"
            variant="secondary"
            icon={<Lock aria-hidden className="size-3.5" />}
            aria-label={`Lock annual quote for ${provider} ${name}`}
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
            className="w-full px-3 text-caption"
          >
            Lock quote
          </Button>
        </footer>
      )}
    </Card>
  );
}
