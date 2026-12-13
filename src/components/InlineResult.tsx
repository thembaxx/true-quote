"use client";

import { Check, SealCheck } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Segmented } from "@/components/ui/Segmented";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CatchBlock } from "@/components/cards/CardExtras";
import { CATEGORY_LABEL, CATEGORY_SOURCE } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { duration, ease, spring } from "@/lib/motion";
import type { InlineMetric, InlineSummary } from "@/lib/inline-result";
import { Tooltip } from "@/components/ui/Tooltip";
import { useCadencePreference } from "@/lib/ui-preferences";

const isFigureValue = (value: string) => value.length <= 48 && !/[.!?]\s/.test(value);

type FigureView = "month" | "year";

function MetricRow({ metric }: { metric: InlineMetric }) {
  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-footnote text-ink-muted">{metric.label}</dt>
        <dd className="text-right text-callout font-semibold text-ink">{metric.value}</dd>
      </div>
      {metric.hint && <p className="text-footnote text-ink-muted">{metric.hint}</p>}
    </div>
  );
}

/**
 * The compact answer inside an assistant turn.
 *
 * It is a projection of the verified cards, not a second source of truth: every
 * number and catch here is copied from a card that verifySpec has already read.
 * Presented as a left aligned packet like the full card — provider tile and
 * name, then the catch, then the amount, in the same order.
 *
 * The wide form is a container query on the reply column (`.reply-column`), not
 * a viewport breakpoint: the panel takes the row whenever the column it sits in
 * is wide enough, so a 1024px laptop gets the same record as a 1440px desk.
 */
export function InlineResult({ summary }: { summary: InlineSummary }) {
  const reduce = useReducedMotion();
  const enter = reduce ? { opacity: 0 } : { opacity: 0, y: 10 };
  const settled = reduce ? { opacity: 1 } : { opacity: 1, y: 0 };
  const hasAnnual = Boolean(
    summary.best?.annualTotalZar !== undefined &&
    summary.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
  // One cadence rule for offer surfaces: the monthly figure is the hero, and
  // the yearly figure is the opt-in tab (and the pinned annual summary).
  // Cards already lead monthly, so the inline answer stays comparable to them.
  // The choice itself is the same remembered preference the decks use.
  const [cadence, setCadence] = useCadencePreference();
  const view: FigureView = cadence === "annual" ? "year" : "month";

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
        className="squircle my-6 flex w-full max-w-[34rem] flex-col gap-3 rounded-sheet border border-line/60 bg-shell px-5 py-4 shadow-link-widget"
      >
        {summary.metrics.length > 0 ? (
          <dl className="flex flex-col divide-y divide-line/70">
            {summary.metrics.map((item, index) => (
              <div key={`${item.label}-${index}`} className="flex flex-col gap-1 py-2">
                <p className="text-caption text-ink-subtle">{item.label}</p>
                {isFigureValue(item.value) ? (
                  <Figure value={item.value} size="figure" className="mt-1 text-ink" />
                ) : (
                  <p className="mt-1 max-w-wide text-pretty text-body text-ink">
                    {keepMoneyTogether(item.value)}
                  </p>
                )}
                {item.hint && (
                  <p className="mt-0.5 max-w-prose text-callout text-ink-muted">{item.hint}</p>
                )}
              </div>
            ))}
          </dl>
        ) : summary.scenario ? (
          <div className="flex flex-col items-start gap-3 py-2 text-left">
            <ProviderTile name={summary.scenario.plan.split(/\s+/)[0]} size="hero" />
            <div>
              <p className="text-caption text-ink-subtle">
                {summary.scenario.plan} · {summary.scenario.scenario}
              </p>
              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <Figure value={formatZar(summary.scenario.outOfPocketZar)} size="figure" />
                <span className="text-caption text-ink-subtle">out of pocket</span>
              </div>
              <p className="mt-1 text-footnote text-ink-muted">
                on a {formatZar(summary.scenario.typicalCostZar)} benchmark bill
              </p>
            </div>
            {summary.scenario.caveat && (
              <p className="max-w-prose text-pretty text-footnote text-ink-muted">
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
      className="squircle my-6 flex w-full max-w-[34rem] flex-col gap-3 rounded-sheet border border-accent/35 bg-shell px-5 py-4 shadow-link-widget @min-[44rem]:grid @min-[44rem]:max-w-none @min-[44rem]:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] @min-[44rem]:items-start @min-[44rem]:gap-x-10 @min-[44rem]:gap-y-4 @min-[44rem]:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-1 @min-[44rem]:col-span-2 @min-[44rem]:row-start-1">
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

      {/* Who the option is and what it costs sit in one column; the catch keeps
          the other at a reading measure. At desk width the whole panel takes the
          row instead of a 34rem card in a mostly empty one. */}
      <div className="flex flex-col gap-2 @min-[44rem]:col-start-1 @min-[44rem]:row-start-2">
        <div className="flex flex-col items-start gap-2 py-2 text-left">
          <div className="flex w-full items-center gap-3.5">
            <ProviderTile name={best.provider} size="lg" />
            <div className="min-w-0">
              {/* h2, not h3: this is the turn's first heading under the
                  page h1, and the deck's own h2 follows as its sibling.
                  The classes keep the card-title look either way. */}
              <h2 className="break-words font-sans text-callout font-semibold leading-snug text-ink">
                {best.provider}
              </h2>
              <p className="break-words text-footnote text-ink-muted">{best.name}</p>
              {summary.count > 1 && (
                <p className="text-caption text-ink-muted">
                  {summary.basis === "rank"
                    ? `Best of ${summary.count}`
                    : `Lowest of ${summary.count}`}
                </p>
              )}
            </div>
          </div>

          {/* The catch precedes the figure itself: the flattering number
            never outruns the fine print (same order as the full card). */}
          <div className="w-full border-t border-line/70 pt-4">
            <CatchBlock
              variant="inline"
              text={best.finePrintCatch || "No further catch was returned with this row."}
              provider={best.provider}
              name={best.name}
            />
          </div>
        </div>
      </div>

      {/* justify-center only bites when this column is shorter than the
          catch column beside it (a summary with no metric rows): the
          figure then sits opposite the middle of the catch instead of
          pinning to the top over a dead lower half. When metrics fill
          the column the centering has nothing to distribute. */}
      <div className="flex flex-col gap-2 @min-[44rem]:col-start-2 @min-[44rem]:row-start-2 @min-[44rem]:self-stretch @min-[44rem]:justify-center @min-[44rem]:border-l @min-[44rem]:border-line/70 @min-[44rem]:pl-8">
        {hasAnnual && (
          <Tooltip label="Annual is 12 months of premiums. For medical aid it also includes expected out-of-pocket care">
            <div className="mt-2 shrink-0">
              {/* The same Segmented radio control (and the same words:
                  Monthly/Annual, label "Price period") the deck cadence
                  toggle uses, so the short answer and the cards it
                  summarises speak one vocabulary for one preference. */}
              <Segmented
                label="Price period"
                value={cadence}
                onValueChange={setCadence}
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "annual", label: "Annual" },
                ]}
              />
            </div>
          </Tooltip>
        )}
        <div className="relative mt-1.5 flex items-baseline gap-2" data-inline-figure>
          <Figure value={formatZar(price)} size="figure" className="text-ink" />
          {/* The digits roll; the unit crossfades on the same beat so the
              whole figure changes as one. */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={unit}
              initial={{ opacity: 0, y: 4, filter: reduce ? "blur(0px)" : "blur(2px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -4, filter: reduce ? "blur(0px)" : "blur(2px)" }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="text-caption text-ink-subtle"
            >
              / {unit}
            </motion.span>
          </AnimatePresence>
        </div>
        {/* The expected-care line only exists on the yearly view, so its
            height is held open: switching tabs must not move the metrics. */}
        {hasAnnual && (
          <div className={best.annualShortfallZar !== undefined ? "min-h-[1.3125rem]" : undefined}>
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
        )}

        {summary.metrics.length > 0 && (
          <dl className="flex flex-col divide-y divide-line/70">
            {summary.metrics.map((item, index) => (
              <MetricRow key={`${item.label}-${index}`} metric={item} />
            ))}
          </dl>
        )}
      </div>

      {best.highlight && (
        <p className="flex items-start gap-2 text-footnote text-ink-muted @min-[44rem]:col-start-1 @min-[44rem]:row-start-3">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pb-1 text-caption text-ink-subtle @min-[44rem]:col-span-2">
        {CATEGORY_SOURCE[best.category]}
      </div>
    </motion.section>
  );
}
