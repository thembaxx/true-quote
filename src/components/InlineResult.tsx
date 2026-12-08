"use client";

import { useState } from "react";
import { Check, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedTabs } from "@/components/easyui/animated-tabs";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CATEGORY_LABEL, CATEGORY_SOURCE } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { duration, ease, spring } from "@/lib/motion";
import type { InlineMetric, InlineSummary } from "@/lib/inline-result";

const isFigureValue = (value: string) => value.length <= 48 && !/[.!?]\s/.test(value);

type FigureView = "month" | "year";

function MetricRow({ metric }: { metric: InlineMetric }) {
  return (
    <div className="flex flex-col gap-1 py-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-footnote text-ink-muted">{metric.label}</dt>
        <dd className="text-right text-callout font-semibold leading-snug text-ink">
          {metric.value}
        </dd>
      </div>
      {metric.hint && <p className="text-caption leading-relaxed text-ink-muted">{metric.hint}</p>}
    </div>
  );
}

/**
 * The compact answer inside an assistant turn.
 *
 * It is a projection of the verified cards, not a second source of truth: every
 * number and catch here is copied from a card that verifySpec has already read.
 * Presented as a centred hero shell — provider tile, name, amount — with the
 * catch in an inset row before the highlight, same order as the full card.
 */
export function InlineResult({ summary }: { summary: InlineSummary }) {
  const reduce = useReducedMotion();
  const enter = reduce ? { opacity: 0 } : { opacity: 0, y: 10, filter: "blur(6px)" };
  const settled = reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" };
  const hasAnnual = Boolean(
    summary.best?.annualTotalZar !== undefined &&
    summary.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
  const [view, setView] = useState<FigureView>(hasAnnual ? "year" : "month");

  const best = summary.best;

  if (!best) {
    if (summary.metrics.length === 0 && !summary.scenario) return null;
    return (
      <motion.section
        data-inline-result=""
        aria-label="Short answer"
        initial={enter}
        animate={settled}
        transition={spring.gentle}
        className="squircle my-6 flex flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-3 shadow-link-widget"
      >
        {summary.metrics.length > 0 ? (
          <dl className="flex flex-col divide-y divide-line/70 rounded-row bg-inset px-4 py-1.5">
            {summary.metrics.map((item, index) => (
              <div key={`${item.label}-${index}`} className="flex flex-col gap-1 py-2.5">
                <p className="text-caption leading-none text-ink-subtle">{item.label}</p>
                {isFigureValue(item.value) ? (
                  <Figure value={item.value} size="figure" className="mt-1 text-ink" />
                ) : (
                  <p className="mt-1 max-w-[62ch] text-pretty text-body leading-relaxed text-ink">
                    {keepMoneyTogether(item.value)}
                  </p>
                )}
                {item.hint && (
                  <p className="mt-0.5 max-w-[52ch] text-callout leading-relaxed text-ink-muted">
                    {item.hint}
                  </p>
                )}
              </div>
            ))}
          </dl>
        ) : summary.scenario ? (
          <div className="flex flex-col items-center gap-3 rounded-row bg-inset px-4 py-5 text-center">
            <ProviderTile name={summary.scenario.plan.split(/\s+/)[0]} size="hero" />
            <div>
              <p className="text-caption leading-none text-ink-subtle">
                {summary.scenario.plan} · {summary.scenario.scenario}
              </p>
              <div className="mt-2.5 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1">
                <Figure value={formatZar(summary.scenario.outOfPocketZar)} size="figure" />
                <span className="text-caption text-ink-subtle">out of pocket</span>
              </div>
              <p className="mt-1 text-caption text-ink-muted">
                on a {formatZar(summary.scenario.typicalCostZar)} benchmark bill
              </p>
            </div>
            {summary.scenario.caveat && (
              <p className="max-w-[56ch] text-pretty text-caption leading-relaxed text-ink-muted">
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
      initial={enter}
      animate={settled}
      transition={spring.gentle}
      className="squircle my-6 flex flex-col gap-3 rounded-sheet border border-accent/35 bg-shell p-3 shadow-link-widget"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pt-1">
        <div className="flex min-w-0 items-center gap-2 text-caption text-ink-subtle">
          <SealCheck aria-hidden className="size-3.5 shrink-0 text-verify" weight="fill" />
          <span className="font-semibold text-verify">
            {summary.count > 1
              ? summary.basis === "rank"
                ? "Top ranked"
                : "Lowest price"
              : "Short answer"}
          </span>
          <span aria-hidden>·</span>
          <span className="truncate">{CATEGORY_LABEL[best.category]}</span>
        </div>
        {summary.count > 1 && (
          <p className="text-caption tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")} <span className="text-ink-subtle/60">/</span>{" "}
            {String(summary.count).padStart(2, "0")}
          </p>
        )}
      </div>

      <div className="flex flex-col items-center gap-2 rounded-row bg-inset px-4 pb-5 pt-5 text-center">
        <ProviderTile name={best.provider} size="hero" />
        <h3 className="mt-1 max-w-[24ch] text-balance font-sans text-[1.75rem] font-semibold leading-[1.08] tracking-[-0.03em] text-ink">
          {best.provider}
        </h3>
        <p className="text-callout leading-snug text-ink-muted">{best.name}</p>
        {summary.count > 1 && (
          <p className="text-caption text-ink-muted">
            {summary.basis === "rank" ? `Best of ${summary.count}` : `Lowest of ${summary.count}`}
          </p>
        )}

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
            className="mt-2 shrink-0"
          />
        )}
        <div className="relative mt-1.5 flex items-baseline justify-center gap-2">
          <Figure value={formatZar(price)} size="figure" className="text-ink" />
          {/* The digits roll; the unit crossfades on the same beat so the
              whole figure changes as one. */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={unit}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: duration.quick, ease: ease.out }}
              className="text-caption text-ink-subtle"
            >
              / {unit}
            </motion.span>
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {view === "year" && best.annualShortfallZar !== undefined && (
            <motion.p
              key="annual-care"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: duration.short, ease: ease.out }}
              className="text-caption tabular-nums text-ink-muted"
            >
              incl. {formatZar(best.annualShortfallZar)} expected care
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Catch before the highlight: the flattering line never outruns the
          fine print (same order as the full card). */}
      <div className="rounded-row bg-inset px-4 py-3.5">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 max-w-[64ch] text-pretty text-callout leading-[1.5] text-ink">
          {best.finePrintCatch
            ? keepMoneyTogether(best.finePrintCatch)
            : "No further catch was returned with this row."}
        </p>
      </div>

      {best.highlight && (
        <p className="flex items-start gap-2 px-2 text-footnote leading-relaxed text-ink-muted">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      {summary.metrics.length > 0 && (
        <dl className="flex flex-col divide-y divide-line/70 rounded-row bg-inset px-4 py-1.5">
          {summary.metrics.map((item, index) => (
            <MetricRow key={`${item.label}-${index}`} metric={item} />
          ))}
        </dl>
      )}

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2 pb-1 text-caption text-ink-subtle">
        {CATEGORY_SOURCE[best.category]}
      </div>
    </motion.section>
  );
}
