"use client";

import { useState } from "react";
import {
  ArrowDown,
  Check,
  Lock,
  SealCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { AnimatedNumber } from "@/components/easyui/animated-number";
import { AnimatedTabs } from "@/components/easyui/animated-tabs";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { InlineMetric, InlineOffer, InlineSummary } from "@/lib/inline-result";

const SOURCE: Record<QuoteCategory, string> = {
  medical: "2025 medical rate table",
  insurance: "2025 insurance rate table",
  credit: "2025 personal loan table",
};

const CATEGORY_LABEL: Record<QuoteCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal loan",
};

const isFigureValue = (value: string) => value.length <= 48 && !/[.!?]\s/.test(value);

type FigureView = "month" | "year";

function inlineQuote(offer: InlineOffer) {
  return {
    productId: offer.productId,
    category: offer.category,
    provider: offer.provider,
    name: offer.name,
    monthlyZar: offer.monthlyZar,
    finePrintCatch: offer.finePrintCatch,
  };
}

function MetricRow({ metric }: { metric: InlineMetric }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
        {metric.label}
      </dt>
      <dd className="text-callout font-semibold leading-snug text-ink">{metric.value}</dd>
      {metric.hint && <p className="text-caption leading-relaxed text-ink-muted">{metric.hint}</p>}
    </div>
  );
}

/**
 * The compact answer inside an assistant turn.
 *
 * It is a projection of the verified cards, not a second source of truth: every
 * number and catch here is copied from a card that verifySpec has already read.
 * A product answer keeps the full deck below for comparison and the lock. A prose
 * or scenario answer is complete here, so its single card is not repeated.
 */
export function InlineResult({
  summary,
  deckId,
  onShowAll,
}: {
  summary: InlineSummary;
  deckId?: string;
  onShowAll?: () => void;
}) {
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(summary.best?.productId ?? "");
  const turnId = useTurnId();
  const hasAnnual = Boolean(
    summary.best?.annualTotalZar !== undefined &&
      summary.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
  const [view, setView] = useState<FigureView>(
    hasAnnual ? "year" : "month",
  );

  const best = summary.best;
  const metric = summary.metrics[0];

  if (!best) {
    return (
      <section
        data-inline-result=""
        aria-label="Short answer"
        className="my-5 border-y border-line py-5"
      >
        <div className="flex items-center gap-2">
          <SealCheck aria-hidden className="size-3.5 text-verify" weight="fill" />
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            The short answer
          </p>
        </div>

        {summary.metrics.length > 0 ? (
          <div className="mt-4 flex flex-col gap-4">
            {summary.metrics.map((item, index) => (
              <div
                key={`${item.label}-${index}`}
                className={index === 0 ? "" : "border-t border-line pt-4"}
              >
                <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
                  {item.label}
                </p>
                {isFigureValue(item.value) ? (
                  <Figure value={item.value} size="figure" className="mt-2 text-ink" />
                ) : (
                  <p className="mt-3 max-w-[62ch] text-pretty text-body leading-relaxed text-ink">
                    {keepMoneyTogether(item.value)}
                  </p>
                )}
                {item.hint && (
                  <p className="mt-2 max-w-[52ch] text-callout leading-relaxed text-ink-muted">
                    {item.hint}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : summary.scenario ? (
          <div className="mt-4">
            <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
              {summary.scenario.plan} · {summary.scenario.scenario}
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Figure value={formatZar(summary.scenario.outOfPocketZar)} size="figure" />
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
                out of pocket
              </span>
              <span className="text-caption text-ink-muted">
                on a {formatZar(summary.scenario.typicalCostZar)} benchmark bill
              </span>
            </div>
            {summary.scenario.caveat && (
              <p className="mt-3 max-w-[56ch] text-caption leading-relaxed text-ink-muted">
                {keepMoneyTogether(summary.scenario.caveat)}
              </p>
            )}
          </div>
        ) : null}
      </section>
    );
  }

  const price = view === "year" && best.annualTotalZar !== undefined ? best.annualTotalZar : best.monthlyZar;
  const unit = view === "year" && best.annualTotalZar !== undefined ? "year" : "month";
  const rank = best.rank ?? 1;
  const showDeckLink = Boolean(summary.count > 1 && deckId && onShowAll);

  const lock = () => {
    if (blocked) return;
    openQuote(inlineQuote(best), turnId ? { kind: "turn", turnId } : undefined);
  };

  return (
    <section
      data-inline-result=""
      aria-label="Short answer"
      className="my-5 border-y border-line py-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-verify" />
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            {summary.count > 1 ? "The verdict" : "The short answer"}
          </p>
          <span aria-hidden className="h-3 w-px bg-line-strong" />
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle">
            {CATEGORY_LABEL[best.category]}
          </p>
        </div>
        {summary.count > 1 && (
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            {String(rank).padStart(2, "0")} <span className="text-ink-subtle/60">/</span>{" "}
            {String(summary.count).padStart(2, "0")}
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
            {best.provider}
          </p>
          <h3 className="mt-2 max-w-[24ch] text-balance font-serif text-[clamp(1.55rem,3.2vw,2rem)] font-medium leading-[1.06] tracking-[-0.035em] text-ink">
            {best.name}
          </h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-muted">
            <span className="inline-flex items-center gap-1 text-verify">
              <SealCheck aria-hidden className="size-3.5" weight="fill" />
              Checked again in your browser
            </span>
            {summary.count > 1 && (
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span aria-hidden className="hidden size-1 rounded-full bg-line-strong sm:inline-block" />
                <span>
                  {summary.basis === "rank"
                    ? `Best verified match of ${summary.count}`
                    : `Lowest verified premium of ${summary.count}`}
                </span>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          {hasAnnual && (
            <AnimatedTabs
              tabs={[
                { id: "month", label: "Monthly" },
                { id: "year", label: "Yearly" },
              ]}
              activeTab={view}
              onChange={(next) => setView(next as FigureView)}
              renderContent={false}
              ariaLabel="Show monthly or yearly figure"
              className="shrink-0"
            />
          )}
          <div className="flex items-baseline gap-2">
            <AnimatedNumber
              value={price}
              prefix="R"
              separator={"\u00A0"}
              className="!font-serif text-[clamp(2.15rem,5.8vw,3.1rem)] font-semibold leading-none tracking-[-0.045em] text-ink"
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
              / {unit}
            </span>
          </div>
          {view === "year" && best.annualShortfallZar !== undefined && (
            <p className="text-caption text-ink-muted">
              incl. {formatZar(best.annualShortfallZar)} expected care
            </p>
          )}
        </div>
      </div>

      {best.highlight && (
        <p className="mt-4 flex items-start gap-2 text-callout leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      <div className="mt-4 border-l-2 border-warn pl-4">
        <p className="font-mono text-[11px] font-semibold uppercase leading-none tracking-[0.12em] text-warn">
          The catch
        </p>
        <p className="mt-2 max-w-[64ch] text-pretty text-[1rem] leading-[1.55] text-ink">
          {best.finePrintCatch
            ? keepMoneyTogether(best.finePrintCatch)
            : "No further catch was returned with this row."}
        </p>
      </div>

      {metric && (
        <dl className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <MetricRow metric={metric} />
          {summary.metrics[1] && <MetricRow metric={summary.metrics[1]} />}
        </dl>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {blocked ? (
            <p className="flex items-start gap-2 text-footnote text-ink">
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
              <span>The rate table does not back this figure, so the quote cannot be locked.</span>
            </p>
          ) : (
            <Button
              size="sm"
              variant="primary"
              icon={<Lock aria-hidden className="size-3.5" />}
              onClick={lock}
              aria-label={`Lock quote for ${best.provider} ${best.name}`}
            >
              Lock this quote
            </Button>
          )}
          {showDeckLink && (
            <Button
              size="sm"
              variant="ghost"
              icon={<ArrowDown aria-hidden className="size-3.5" />}
              onClick={onShowAll}
              aria-controls={deckId}
            >
              All {summary.count} options
            </Button>
          )}
        </div>

        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-ink-subtle">
          <SealCheck aria-hidden className="size-3.5 shrink-0 text-verify" weight="fill" />
          {SOURCE[best.category]}
          <span aria-hidden className="mx-1 size-1 rounded-full bg-line-strong" />
          <span>Prices are indicative</span>
        </p>
      </div>
    </section>
  );
}