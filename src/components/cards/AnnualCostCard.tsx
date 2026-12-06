"use client";

import { Check, Lock, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";
import { Pill } from "@/components/ui/Pill";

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
      className={`group relative flex h-full flex-col gap-3.5 overflow-hidden p-5 transition-[border-color,box-shadow] duration-short ease-ui hover:border-accent/40 hover:shadow-lift has-[:focus-visible]:border-accent/70${
        featured ? " border-accent/35" : ""
      } ${blocked ? "" : "cursor-pointer"}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-micro uppercase text-ink-subtle">{provider}</p>
          <h3 className="mt-1.5 line-clamp-2 text-title-3 font-semibold text-ink">{name}</h3>
        </div>
        {(featured || badge) && (
          <Pill tone="accent" dot>
            {badge ?? "Best annual cost"}
          </Pill>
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
        <Button
          variant={featured ? "primary" : "secondary"}
          fullWidth
          icon={<Lock aria-hidden className="size-4" />}
          aria-label={`Lock annual quote for ${provider} ${name}`}
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
          className="mt-auto"
        >
          Lock quote
        </Button>
      )}
    </Card>
  );
}