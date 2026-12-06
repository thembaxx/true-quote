"use client";

import { Check, Lock, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

function initialsOf(provider: string): string {
  return provider
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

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
      data-spotlight=""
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
      className={`spotlight group relative flex h-full flex-col gap-3.5 overflow-hidden rounded-card border p-4 transition-[border-color,box-shadow] duration-short ease-ui hover:border-accent/50 hover:shadow-lift has-[:focus-visible]:border-accent/70 sm:p-5${
        featured ? " border-accent/40" : ""
      } ${blocked ? "" : "cursor-pointer"}`}
    >
      {featured && <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-accent" />}

      <header className="flex items-start gap-3">
        <span
          aria-hidden
          className={`grid size-9 shrink-0 place-items-center rounded-full font-mono text-[0.7rem] font-semibold tracking-[0.02em] ${
            featured
              ? "bg-accent-fill text-on-accent"
              : "border border-line bg-muted text-ink-muted"
          }`}
        >
          {initialsOf(provider) || "TQ"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-footnote font-semibold text-ink">{provider}</p>
          <h3 className="mt-0.5 line-clamp-2 font-serif text-[1.15rem] font-semibold leading-[1.2] text-ink">
            {name}
          </h3>
        </div>
        {(featured || badge) && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2 py-1 text-micro font-semibold uppercase tracking-[0.06em] text-accent">
            <SealCheck aria-hidden className="size-3" weight="fill" />
            {badge ?? "Lowest year"}
          </span>
        )}
      </header>

      <Figure value={formatZar(annualTotalZar)} size="figure" post="/ year · indicative" />

      <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-warn-soft">
        <span className="h-full bg-accent-fill" style={{ width: `${premiumShare}%` }} />
        <span className="h-full bg-warn" style={{ width: `${100 - premiumShare}%` }} />
      </div>
      <p className="text-caption text-ink-subtle">
        Premiums are {premiumShare}% of the annual total; expected out-of-pocket care is{" "}
        {100 - premiumShare}%. Benchmarked, not a bill.
      </p>

      <dl className="grid gap-2 text-callout">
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
        <p className="flex gap-2 text-callout leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{highlight}</span>
        </p>
      )}

      <Callout tone="catch">{finePrintCatch}</Callout>

      {blocked ? (
        <p className="mt-auto flex items-start gap-2 rounded-input border border-warn/25 bg-warn-soft/60 px-3 py-2.5 text-footnote text-ink">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
          <span>The rate table does not back this annual total, so the quote cannot be locked.</span>
        </p>
      ) : (
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-micro font-semibold uppercase tracking-[0.06em] ${
              featured ? "bg-accent-soft text-accent" : "border border-line bg-muted text-ink-muted"
            }`}
          >
            <span aria-hidden className="size-1 rounded-full bg-current" />
            {featured ? "Recommended" : "Priced"}
          </span>
          <Button
            size="sm"
            variant={featured ? "primary" : "secondary"}
            icon={<Lock aria-hidden className="size-3.5" />}
            aria-label={`Lock annual quote for ${provider} ${name}`}
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
            className="px-3 text-caption"
          >
            Lock
          </Button>
        </footer>
      )}
    </Card>
  );
}
