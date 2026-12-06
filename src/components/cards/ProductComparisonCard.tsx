"use client";

import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  CaretDown,
  Check,
  Lock,
  SealCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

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

function initialsOf(provider: string): string {
  return provider
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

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
  compact = false,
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
  /** A landing card keeps the catch and the action, and drops the method note. */
  compact?: boolean;
}) {
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(productId);
  const turnId = useTurnId();
  const [inspecting, setInspecting] = useState(false);
  // Only the option the engine ranked first gets the solid treatment.
  const featured = rank === 1;
  const interactive = !previewHref && !blocked;

  const lock = () =>
    openQuote(
      { productId, category, provider, name, monthlyZar, finePrintCatch },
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
        monthlyZar,
        finePrintCatch,
        rank,
      })}
      style={{ "--i": Math.max(0, (rank ?? 1) - 1) } as CSSProperties}
      onClick={interactive ? lock : undefined}
      className={`desk-pop spotlight group relative flex h-full flex-col gap-3.5 overflow-hidden rounded-card border p-4 transition-[border-color,box-shadow] duration-short ease-ui hover:border-accent/50 hover:shadow-lift has-[:focus-visible]:border-accent/70 sm:p-5${
        featured ? " border-accent/40" : ""
      } ${interactive ? "cursor-pointer" : ""}`}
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
      </header>

      <div>
        <Figure value={formatZar(monthlyZar)} size="figure" post="/ month" />
        {highlight && !compact && (
          <p className="mt-2.5 flex gap-2 text-callout leading-relaxed text-ink-muted">
            <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
            <span>{keepMoneyTogether(highlight)}</span>
          </p>
        )}
      </div>

      <Callout tone="catch">{finePrintCatch}</Callout>

      {!compact && (
        <div
          id={`inspect-${productId}`}
          className="reveal"
          data-open={inspecting}
          aria-hidden={!inspecting}
        >
          <div>
            <div className="flex flex-col gap-1.5 pb-1 text-caption leading-relaxed text-ink-muted">
              <p>{BASIS[category]}</p>
              <p className="flex items-start gap-1.5 text-ink-subtle">
                <SealCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
                Source: {SOURCE[category]}
              </p>
            </div>
          </div>
        </div>
      )}

      {blocked ? (
        <p className="mt-auto flex items-start gap-2 rounded-input border border-warn/25 bg-warn-soft/60 px-3 py-2.5 text-footnote text-ink">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
          <span>The rate table does not back this figure, so the quote cannot be locked.</span>
        </p>
      ) : (
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-micro font-semibold uppercase tracking-[0.06em] ${
              featured
                ? "bg-accent-soft text-accent"
                : "border border-line bg-muted text-ink-muted"
            }`}
          >
            {featured ? (
              <SealCheck aria-hidden className="size-3" weight="fill" />
            ) : (
              <span aria-hidden className="size-1 rounded-full bg-current" />
            )}
            {featured ? (badge ?? "Recommended") : "Priced"}
          </span>

          <div className="flex items-center gap-1">
            {!compact && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setInspecting((value) => !value);
                }}
                aria-expanded={inspecting}
                aria-controls={`inspect-${productId}`}
                className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-caption font-semibold text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Inspect
                <CaretDown
                  aria-hidden
                  className={
                    "size-3 transition-transform duration-short " + (inspecting ? "rotate-180" : "")
                  }
                />
              </button>
            )}

            {previewHref ? (
              <a
                href={previewHref}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-caption font-semibold transition-[background-color,border-color,transform] duration-short hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  featured
                    ? "bg-accent-fill text-on-accent hover:brightness-110"
                    : "border border-line text-ink hover:border-accent/50 hover:bg-accent-soft"
                }`}
              >
                Compare
                <ArrowUpRight aria-hidden className="size-3" weight="bold" />
              </a>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                icon={<Lock aria-hidden className="size-3.5" />}
                aria-label={`Lock quote for ${provider} ${name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  lock();
                }}
                className="px-3 text-caption"
              >
                Lock
              </Button>
            )}
          </div>
        </footer>
      )}
    </Card>
  );
}
