"use client";

import { ArrowUpRight, Check, Lock, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";
import { Pill } from "@/components/ui/Pill";

const BASIS: Record<QuoteCategory, string> = {
  medical: "Indicative monthly premium, before the scheme's rules and waiting periods.",
  insurance: "Indicative monthly premium, before the insurer's risk assessment.",
  credit: "Instalment, fees and credit life, before an affordability assessment.",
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
  previewHref,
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
  /** Landing preview: run the real prompt instead of opening a lock sheet. */
  previewHref?: string;
}) {
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(productId);
  const turnId = useTurnId();
  // Only the option the engine ranked first gets the solid action.
  const featured = rank === 1;

  return (
    <Card
      as="article"
      data-card-row={JSON.stringify({
        productId,
        category,
        provider,
        name,
        monthlyZar,
        finePrintCatch,
        rank,
      })}
      className={`group relative flex h-full flex-col gap-3.5 overflow-hidden p-5 transition-[border-color,box-shadow] duration-short ease-ui hover:border-accent/40 hover:shadow-lift has-[:focus-visible]:border-accent/70${
        featured ? " border-accent/35" : ""
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-footnote font-medium text-ink-muted">{provider}</p>
          <h3 className="mt-1 line-clamp-2 text-title-3 font-semibold text-ink">{name}</h3>
        </div>
        {(featured || badge) && (
          <Pill tone="accent" dot>
            {badge ?? "Best match"}
          </Pill>
        )}
      </header>

      <Figure value={formatZar(monthlyZar)} size="figure" post="/ month" />

      {highlight && (
        <p className="flex gap-2 text-callout leading-relaxed text-ink-muted max-[359px]:hidden">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{keepMoneyTogether(highlight)}</span>
        </p>
      )}

      <Callout tone="catch">{finePrintCatch}</Callout>

      <p className="text-caption leading-relaxed text-ink-subtle">{BASIS[category]}</p>

      {blocked ? (
        <p className="mt-auto flex items-start gap-2 rounded-input border border-warn/25 bg-warn-soft/60 px-3 py-2.5 text-footnote text-ink">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
          <span>The rate table does not back this figure, so the quote cannot be locked.</span>
        </p>
      ) : previewHref ? (
        <a
          href={previewHref}
          className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded-control text-footnote font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-short hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent after:absolute after:inset-0 after:content-['']"
        >
          See this quote
          <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
        </a>
      ) : (
        <Button
          variant={featured ? "primary" : "secondary"}
          fullWidth
          icon={<Lock aria-hidden className="size-4" />}
          onClick={() =>
            openQuote(
              { productId, category, provider, name, monthlyZar, finePrintCatch },
              turnId ? { kind: "turn", turnId } : undefined,
            )
          }
          className="mt-auto after:absolute after:inset-0 after:content-['']"
        >
          Lock quote
        </Button>
      )}
    </Card>
  );
}