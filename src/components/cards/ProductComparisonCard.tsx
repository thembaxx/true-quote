"use client";

import { useState, type CSSProperties } from "react";
import { ArrowUpRight, CaretDown, Check, Lock, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";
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
  /** A compact card keeps the catch and the action, and drops the method note. */
  compact?: boolean;
}) {
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(productId);
  const turnId = useTurnId();
  const [inspecting, setInspecting] = useState(false);
  // Only the option the engine ranked first gets the quiet seal.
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
      className={`desk-pop group relative flex h-full flex-col overflow-hidden rounded-card border bg-surface p-5 transition-[border-color,box-shadow] duration-short ease-ui hover:border-edge hover:shadow-lift has-[:focus-visible]:border-accent sm:p-6 ${
        featured ? "border-accent/35" : "border-line"
      } ${interactive ? "cursor-pointer" : ""}`}
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
            {provider}
          </p>
          <h3 className="mt-2 line-clamp-2 font-sans text-[1.375rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {name}
          </h3>
        </div>
        {featured ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-verify">
            <SealCheck aria-hidden className="size-3.5" weight="fill" />
            {badge ?? "Best match"}
          </span>
        ) : rank ? (
          <span aria-hidden className="font-mono text-[11px] tracking-[0.08em] text-ink-subtle">
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-2.5 border-t border-line pt-4">
        <Figure value={formatZar(monthlyZar)} size="figure" className="text-ink" />
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
          / month
        </span>
      </div>

      {highlight && !compact && (
        <p className="mt-3 flex gap-2 text-callout leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{keepMoneyTogether(highlight)}</span>
        </p>
      )}

      <div className="mt-5 border-l-2 border-warn pl-4">
        <p className="font-mono text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-warn">
          The catch
        </p>
        <p className="mt-2 text-pretty text-callout leading-[1.55] text-ink">
          {keepMoneyTogether(finePrintCatch)}
        </p>
      </div>

      {!compact && (
        <div id={`inspect-${productId}`} className="reveal" data-open={inspecting} aria-hidden={!inspecting}>
          <div>
            <div className="flex flex-col gap-1.5 py-2 text-caption leading-relaxed text-ink-muted">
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
        <p className="mt-auto flex items-start gap-2 border-t border-warn/25 pt-3 text-footnote text-ink">
          <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
          <span>The rate table does not back this figure, so the quote cannot be locked.</span>
        </p>
      ) : (
        <footer className="mt-auto flex flex-col items-stretch gap-2 border-t border-line pt-3">
          {!compact ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setInspecting((value) => !value);
              }}
              aria-expanded={inspecting}
              aria-controls={`inspect-${productId}`}
              className="inline-flex min-h-11 items-center gap-1 self-start rounded-control px-1 text-caption font-medium text-ink-muted transition-colors duration-short hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              How this is priced
              <CaretDown
                aria-hidden
                className={"size-3 transition-transform duration-short " + (inspecting ? "rotate-180" : "")}
              />
            </button>
          ) : (
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
              Indicative · 2025
            </span>
          )}

          {previewHref ? (
            <a
              href={previewHref}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-control text-caption font-semibold text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Compare
              <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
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
              className="w-full px-3 text-caption"
            >
              Lock quote
            </Button>
          )}
        </footer>
      )}
    </Card>
  );
}
