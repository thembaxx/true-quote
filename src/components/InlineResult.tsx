"use client";

import { useState } from "react";
import { Check, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { AnimatedNumber } from "@/components/easyui/animated-number";
import { AnimatedTabs } from "@/components/easyui/animated-tabs";
import { Figure } from "@/components/ui/Figure";
import type { QuoteCategory } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";
import type { InlineMetric, InlineSummary } from "@/lib/inline-result";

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
 */
export function InlineResult({ summary }: { summary: InlineSummary }) {
  const hasAnnual = Boolean(
    summary.best?.annualTotalZar !== undefined &&
      summary.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
  const [view, setView] = useState<FigureView>(hasAnnual ? "year" : "month");

  const best = summary.best;
  const metric = summary.metrics[0];

  if (!best) {
    return (
      <motion.section
        data-inline-result=""
        aria-label="Short answer"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring.gentle}
        className="card-specular my-4 rounded-card border border-line bg-surface p-5"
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
      </motion.section>
    );
  }

  const price =
    view === "year" && best.annualTotalZar !== undefined ? best.annualTotalZar : best.monthlyZar;
  const unit = view === "year" && best.annualTotalZar !== undefined ? "year" : "month";
  const rank = best.rank ?? 1;

  return (
    <motion.section
      data-inline-result=""
      aria-label="Short answer"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.gentle}
      className="card-specular my-4 rounded-card border border-accent/35 bg-surface p-5 ring-1 ring-inset ring-accent/10"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
          <SealCheck aria-hidden className="size-3.5 shrink-0 text-verify" weight="fill" />
          <span className="font-semibold text-verify">
            {summary.count > 1 ? "Best match" : "Short answer"}
          </span>
          <span aria-hidden>·</span>
          <span className="truncate tracking-[0.12em]">{CATEGORY_LABEL[best.category]}</span>
        </div>
        {summary.count > 1 && (
          <p className="font-mono text-[10px] tabular-nums uppercase tracking-[0.14em] text-ink-subtle">
            {String(rank).padStart(2, "0")} <span className="text-ink-subtle/60">/</span>{" "}
            {String(summary.count).padStart(2, "0")}
          </p>
        )}
      </div>

      <div className="mt-3.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
            {best.provider}
          </p>
          <h3 className="mt-1.5 max-w-[24ch] text-balance font-sans text-[clamp(1.35rem,3vw,1.65rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
            {best.name}
          </h3>
          {summary.count > 1 && (
            <p className="mt-1 text-caption text-ink-muted">
              {summary.basis === "rank" ? `Best of ${summary.count}` : `Lowest of ${summary.count}`}
            </p>
          )}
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
              className="!font-mono text-[clamp(1.85rem,5vw,2.55rem)] font-semibold leading-none tracking-[-0.02em] text-ink"
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
              / {unit}
            </span>
          </div>
          {view === "year" && best.annualShortfallZar !== undefined && (
            <p className="text-caption tabular-nums text-ink-muted">
              incl. {formatZar(best.annualShortfallZar)} expected care
            </p>
          )}
        </div>
      </div>

      {best.highlight && (
        <p className="mt-3.5 flex items-start gap-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      <div className="mt-3.5 rounded-[10px] border border-warn/25 bg-warn-soft/45 px-3.5 py-2.5">
        <p className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase leading-none tracking-[0.1em] text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 line-clamp-2 max-w-[64ch] text-pretty text-[0.9375rem] leading-[1.5] text-ink">
          {best.finePrintCatch
            ? keepMoneyTogether(best.finePrintCatch)
            : "No further catch was returned with this row."}
        </p>
      </div>

      {metric && (
        <dl className="mt-3.5 grid gap-2 border-t border-line pt-3.5 sm:grid-cols-2">
          <MetricRow metric={metric} />
          {summary.metrics[1] && <MetricRow metric={summary.metrics[1]} />}
        </dl>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-line pt-3 text-caption text-ink-subtle">
        <SealCheck aria-hidden className="size-3.5 shrink-0 text-verify" weight="fill" />
        {SOURCE[best.category]}
      </div>
    </motion.section>
  );
}