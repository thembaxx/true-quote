"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Check } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Segmented } from "@/components/ui/Segmented";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CatchBlock } from "@/components/cards/CardExtras";
import { CatchComparison } from "@/components/CatchComparison";
import { InlineGpAdjustment } from "@/components/InlineGpAdjustment";
import { WhyThisPrice } from "@/components/RateCardNote";
import { productLabel, productSource } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { duration, ease, spring } from "@/lib/motion";
import { InlineInsuranceAdjustment } from "./inline/InlineInsuranceAdjustment";
import { InlineCardAdjustment } from "./inline/InlineCardAdjustment";
import { InlineLoanAdjustment } from "./inline/InlineLoanAdjustment";
import type { InlineAdjustmentContext, InlineMetric, InlineSummary } from "@/lib/inline-result";
import { Tooltip } from "@/components/ui/Tooltip";
import { useCadencePreference } from "@/lib/ui-preferences";

const isFigureValue = (value: string) => value.length <= 48 && !/[.!?]\s/.test(value);

type FigureView = "month" | "year";

function MetricRow({ metric }: { metric: InlineMetric }) {
  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-callout text-ink-muted">{metric.label}</dt>
        <dd className="text-right text-callout font-semibold text-ink">{metric.value}</dd>
      </div>
      {metric.hint && <p className="text-callout text-ink-muted">{metric.hint}</p>}
    </div>
  );
}

/**
 * The compact answer inside an assistant turn.
 *
 * It is a projection of the verified cards, not a second source of truth: every
 * number and catch here is copied from a card that verifySpec has already read.
 * Presented as a left aligned packet like the full card: provider tile and
 * name, then the catch, then the amount, in the same order.
 *
 * The reading order is the answer, the catch, the principal figure, one
 * relevant adjustment, one primary action, then supporting details. The wide
 * form is a container query on the reply column (`.reply-column`), not a
 * viewport breakpoint: the panel takes the row whenever the column it sits in
 * is wide enough, so a 1024px laptop gets the same record as a 1440px desk.
 */
export function InlineResult({
  summary,
  adjustmentContext: context,
  primaryAction,
  secondaryAction,
}: {
  summary: InlineSummary;
  adjustmentContext?: InlineAdjustmentContext;
  /** The one primary action for this answer, placed after the figure. */
  primaryAction?: ReactNode;
  /** Supporting actions sit below the primary action. */
  secondaryAction?: ReactNode;
}) {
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

  // Keep the tapped segment under the finger when the annual care line appears.
  const period = useRef<HTMLDivElement>(null);
  const previousTop = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    if (period.current && previousTop.current !== undefined) {
      const delta = period.current.getBoundingClientRect().top - previousTop.current;
      if (delta) window.scrollBy({ top: delta, behavior: "instant" });
    }
    previousTop.current = undefined;
  }, [cadence]);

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
        className="my-1 flex w-full max-w-[34rem] flex-col gap-3 py-4"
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
                <span className="text-callout text-ink-subtle">out of pocket</span>
              </div>
              <p className="mt-1 text-callout text-ink-muted">
                on a {formatZar(summary.scenario.typicalCostZar)} benchmark bill
              </p>
            </div>
            {summary.scenario.caveat && (
              <p className="max-w-prose text-pretty text-callout text-ink-muted">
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
  const medicalAdjustment =
    context?.kind === "medical" && best.category === "medical" && summary.offers.length > 1 ? (
      <InlineGpAdjustment initial={context.gpVisitsPerYear} offers={summary.offers} best={best} />
    ) : null;
  const hasActions = Boolean(primaryAction || secondaryAction);

  return (
    <motion.section
      data-inline-result=""
      aria-label="Short answer"
      initial={enter}
      animate={settled}
      transition={spring.gentle}
      data-surface="reply"
      className="flex w-full max-w-[34rem] flex-col rounded-card border border-line/80 bg-shell p-4 shadow-rest gap-3 max-[379px]:gap-2 @min-[48rem]:grid @min-[48rem]:max-w-none @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @min-[48rem]:items-start @min-[48rem]:gap-x-8 @min-[48rem]:gap-y-4 @min-[48rem]:py-5"
    >
      <div
        data-rank-caption=""
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 @min-[48rem]:col-span-2 @min-[48rem]:row-start-1"
      >
        <div className="flex min-w-0 items-center gap-2 text-caption text-ink-subtle">
          <span className="font-semibold tabular-nums">
            {summary.count > 1
              ? summary.basis === "rank"
                ? "Top ranked"
                : "Lowest price"
              : "Short answer"}
          </span>
          <span aria-hidden>·</span>
          <span className="break-words">{productLabel(best.category, best.productId)}</span>
        </div>
        {summary.count > 1 && (
          <p className="text-caption tabular-nums text-ink-subtle">
            {String(rank).padStart(2, "0")} <span className="text-ink-subtle/60">/</span>{" "}
            {String(summary.count).padStart(2, "0")}
          </p>
        )}
      </div>

      {/* Who the option is and what its catch says sit in one column; the
          figure, one adjustment and the primary action sit in the other. */}
      <div className="flex flex-col gap-2 @min-[48rem]:col-start-1 @min-[48rem]:row-start-2">
        <div className="flex flex-col items-start gap-3 max-[379px]:gap-2 text-left">
          <div className="flex w-full items-center gap-3.5">
            <ProviderTile name={best.provider} size="md" />
            <div className="min-w-0">
              {/* h2, not h3: this is the turn's first heading under the
                  page h1, and the deck's own h2 follows as its sibling. */}
              <h2 className="break-words font-sans text-provider font-semibold leading-snug text-ink">
                {best.provider}
              </h2>
              <p className="break-words text-callout text-ink-muted">{best.name}</p>
            </div>
          </div>

          {/* The catch precedes the figure itself: the flattering number
            never outruns the fine print (same order as the full card). */}
          <div className="w-full rounded-input bg-catch-soft/60 px-3 py-2.5 max-[379px]:px-2 max-[379px]:py-2">
            <CatchBlock
              variant="inline"
              text={best.finePrintCatch || "Conditions unavailable. Check with the provider."}
              provider={best.provider}
              name={best.name}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col min-w-0 gap-3 max-[379px]:gap-1.5 @min-[48rem]:border-t-0 @min-[48rem]:pt-0 @min-[48rem]:col-start-2 @min-[48rem]:row-start-2 @min-[48rem]:border-l @min-[48rem]:border-line/70 @min-[48rem]:pl-8">
        <div className="relative flex flex-wrap items-baseline gap-2" data-inline-figure>
          <Figure value={formatZar(price)} size="figure" className="text-ink" />
          {/* The digits roll; the unit crossfades on the same beat so the
              whole figure changes as one. */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={unit}
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -4 }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="text-callout text-ink-subtle"
            >
              / {unit}
            </motion.span>
          </AnimatePresence>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          {hasAnnual && view === "year" && best.annualShortfallZar !== undefined && (
            <motion.p
              key="annual-care"
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -2 }}
              transition={{ duration: duration.short, ease: ease.out }}
              className="text-callout tabular-nums text-ink-muted"
            >
              incl. {formatZar(best.annualShortfallZar)} expected care
            </motion.p>
          )}
        </AnimatePresence>

        {medicalAdjustment}
        {context?.kind === "insurance" && (
          <InlineInsuranceAdjustment key={best.productId} inputs={context} offer={best} />
        )}
        {(context?.kind === "credit" || context?.kind === "home-loan") && (
          <InlineLoanAdjustment key={best.productId} inputs={context} offer={best} />
        )}
        {(context?.kind === "credit-card-payoff" || context?.kind === "credit-card-limit") && (
          <InlineCardAdjustment key={best.productId} inputs={context} offer={best} />
        )}

        {hasActions && (
          <div className="flex w-full flex-col gap-1 max-[379px]:gap-0">
            {primaryAction}
            {secondaryAction && (
              <div className="flex flex-wrap items-center justify-center">{secondaryAction}</div>
            )}
          </div>
        )}
        {hasAnnual && (
          <Tooltip label="Annual is 12 months of premiums. For medical aid it also includes expected out-of-pocket care">
            <div ref={period} className="shrink-0">
              {/* The same Segmented radio control (and the same words:
                  Monthly/Annual, label "Price period") the deck cadence
                  toggle uses, so the short answer and the cards it
                  summarises speak one vocabulary for one preference. */}
              <Segmented
                label="Price period"
                value={cadence}
                onValueChange={(next) => {
                  if (next === cadence) return;
                  previousTop.current = period.current?.getBoundingClientRect().top;
                  setCadence(next);
                }}
                options={[
                  { value: "monthly", label: "Monthly" },
                  { value: "annual", label: "Annual" },
                ]}
              />
            </div>
          </Tooltip>
        )}
      </div>

      <div className="border-t border-line/70 pt-1 @min-[48rem]:col-span-2 @min-[48rem]:row-start-3">
        <CatchComparison offers={summary.offers} />
      </div>

      {summary.metrics.length > 0 && (
        <dl className="flex flex-col divide-y divide-line/70 @min-[48rem]:col-span-2 @min-[48rem]:row-start-4">
          {summary.metrics.map((item, index) => (
            <MetricRow key={`${item.label}-${index}`} metric={item} />
          ))}
        </dl>
      )}

      {best.highlight && (
        <p className="flex items-start gap-2 text-callout text-ink-muted @min-[48rem]:col-span-2 @min-[48rem]:row-start-5">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      <div className="flex flex-col items-start gap-1 text-callout text-ink-subtle @min-[48rem]:col-span-2 @min-[48rem]:row-start-6">
        <WhyThisPrice className="w-full" productId={best.productId} offer={best} />
        <span className="first-letter:uppercase">
          {productSource(best.category, best.productId)}
        </span>
      </div>
    </motion.section>
  );
}
