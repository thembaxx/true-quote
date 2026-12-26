"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Segmented } from "@/components/ui/Segmented";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { QuoteLead } from "./QuoteLead";
import { CatchComparison } from "@/components/CatchComparison";
import { InlineGpAdjustment } from "@/components/InlineGpAdjustment";
import type { AnnualRerunInputs, AnnualRerunRequest } from "@/lib/annual-handoff";
import { BudgetMarkerBar } from "@/components/BudgetMarkerBar";
import { WhyThisPrice } from "@/components/RateCardNote";
import { productSource } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  duration,
  ease,
} from "@/lib/motion";
import { InlineInsuranceAdjustment } from "./inline/InlineInsuranceAdjustment";
import { InlineCardAdjustment } from "./inline/InlineCardAdjustment";
import { InlineLoanAdjustment } from "./inline/InlineLoanAdjustment";
import type {
  InlineAdjustmentContext,
  InlineMetric,
  InlineOffer,
  InlineSummary,
} from "@/lib/inline-result";
import { Tooltip } from "@/components/ui/Tooltip";
import { useCadencePreference } from "@/lib/ui-preferences";

const isFigureValue = (value: string) => value.length <= 48 && !/[.!?]\s/.test(value);

type FigureView = "month" | "year";

function MetricRow({ metric }: { metric: InlineMetric }) {
  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-callout text-ink-muted">{metric.label}</dt>
        <dd className="text-right text-callout font-semibold tabular-nums text-ink">
          {metric.value}
        </dd>
      </div>
      {metric.hint && <p className="text-callout text-ink-muted">{metric.hint}</p>}
    </div>
  );
}

/** Compact price-spread strip derived strictly from the turn's verified offers. */
function OptionSpreadStrip({
  offers,
  bestId,
  annual,
}: {
  offers: readonly InlineOffer[];
  bestId: string;
  annual: boolean;
}) {
  if (offers.length < 2) return null;
  const values = offers.map((offer) =>
    annual && offer.annualTotalZar !== undefined ? offer.annualTotalZar : offer.monthlyZar,
  );
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  if (span <= 0) return null;

  return (
    <div className="mt-2 pt-2 border-t border-line/45" data-option-spread="">
      <div className="relative h-1.5 rounded-full bg-inset" aria-hidden>
        {offers.map((offer) => {
          const val =
            annual && offer.annualTotalZar !== undefined ? offer.annualTotalZar : offer.monthlyZar;
          const pct = ((val - min) / span) * 100;
          const isBest = offer.productId === bestId;
          return (
            <span
              key={offer.productId}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                isBest ? "z-10 size-3 bg-verify ring-2 ring-shell" : "size-2 bg-ink-subtle/70"
              }`}
              style={{ left: `clamp(4px, ${pct}%, calc(100% - 4px))` }}
            />
          );
        })}
      </div>
      <p className="mt-1.5 flex items-baseline justify-between gap-2 text-caption tabular-nums text-ink-subtle">
        <span>{formatZar(min)}</span>
        {/* Quiet on phones so the low and high figures carry the strip; still
            announced to screen readers. */}
        <span className="text-ink-muted max-[399px]:sr-only">
          {offers.length} priced {annual ? "/ yr" : "/ mo"}
        </span>
        <span>{formatZar(max)}</span>
      </p>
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
 */
export function InlineResult({
  annual,
  onAnnualRequest,
  summary,
  adjustmentContext: context,
  primaryAction,
  secondaryAction,
  turnId,
  adaptiveGp,
  budgetZar,
  pricing,
}: {
  pricing?: ReactNode;
  annual?: AnnualRerunInputs | null;
  onAnnualRequest?: (request: AnnualRerunRequest) => boolean;
  summary: InlineSummary;
  adjustmentContext?: InlineAdjustmentContext;
  /** The one primary action for this answer, placed after the figure. */
  primaryAction?: ReactNode;
  /** Supporting actions sit below the primary action. */
  secondaryAction?: ReactNode;
  /** The turn id, so an uncontrolled GP count survives as a session draft. */
  turnId?: string;
  /** The adaptive GP view is active; off keeps the original inline answer. */
  adaptiveGp?: boolean;
  /** The person's stated monthly budget from the tool inputs, when one was given. */
  budgetZar?: number;
}) {
  const reduce = useAppReducedMotion();
  const hasAnnual = Boolean(
    summary.best?.annualTotalZar !== undefined &&
    summary.offers.every((offer) => offer.annualTotalZar !== undefined),
  );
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
        data-entrance-delay={0}
        aria-label="Short answer"
        initial={cardEntranceInitial(reduce)}
        animate={cardEntranceAnimate(reduce)}
        transition={cardEntranceTransition(0, reduce)}
        className="flex w-full max-w-[34rem] flex-col gap-4 rounded-card border border-line/55 bg-shell p-5 shadow-rest sm:p-6"
      >
        {summary.metrics.length > 0 ? (
          <dl className="flex flex-col divide-y divide-line/50">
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
                {summary.scenario.plan}, {summary.scenario.scenario}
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

  const monthly = summary.offers.map((offer) => offer.monthlyZar);
  const price =
    view === "year" && best.annualTotalZar !== undefined ? best.annualTotalZar : best.monthlyZar;
  const unit = view === "year" && best.annualTotalZar !== undefined ? "year" : "month";
  const medicalAdjustment =
    context?.kind === "medical" && best.category === "medical" && summary.offers.length > 1 ? (
      <InlineGpAdjustment
        key={`${turnId ?? "turn"}-${best.productId}`}
        initial={context.gpVisitsPerYear}
        recorded={context.gpVisitsPerYear}
        offers={summary.offers}
        best={best}
        turnId={turnId}
        adaptive={adaptiveGp}
        annual={annual}
        onAnnualRequest={onAnnualRequest}
      />
    ) : null;
  const adjustment =
    medicalAdjustment ??
    (context?.kind === "insurance" ? (
      <InlineInsuranceAdjustment
        key={`${turnId ?? "turn"}-${best.productId}`}
        inputs={context}
        offer={best}
      />
    ) : context?.kind === "credit" || context?.kind === "home-loan" ? (
      <InlineLoanAdjustment
        key={`${turnId ?? "turn"}-${best.productId}`}
        inputs={context}
        offer={best}
      />
    ) : context?.kind === "credit-card-payoff" || context?.kind === "credit-card-limit" ? (
      <InlineCardAdjustment
        key={`${turnId ?? "turn"}-${best.productId}`}
        inputs={context}
        offer={best}
      />
    ) : null);
  const periodControl = (
    <>
      {" "}
      {hasAnnual && (
        <Tooltip label="Annual is 12 months of premiums. For medical aid it also includes expected out-of-pocket care">
          <div ref={period} className="shrink-0">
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
    </>
  );
  const sourceNote = (
    <div className="flex flex-col items-start gap-1 text-callout text-ink-subtle @min-[48rem]:col-span-2">
      <WhyThisPrice className="w-full" productId={best.productId} offer={best} />
      <span className="first-letter:uppercase">{productSource(best.category, best.productId)}</span>
    </div>
  );
  const hasActions = Boolean(primaryAction || secondaryAction);

  return (
    <motion.section
      data-inline-result=""
      data-entrance-delay={0}
      aria-label="Short answer"
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(0, reduce)}
      data-surface="reply"
      className="relative flex w-full max-w-[34rem] flex-col gap-5 py-2 max-[379px]:gap-3 @min-[48rem]:grid @min-[48rem]:max-w-none @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @min-[48rem]:items-start @min-[48rem]:gap-x-8 @min-[48rem]:gap-y-5"
    >
      <div className="relative z-10 flex min-w-0 flex-col gap-3 @min-[48rem]:col-start-1 @min-[48rem]:row-start-1">
        <QuoteLead offer={best} />
      </div>

      <div className="flex flex-col min-w-0 gap-3 max-[379px]:gap-1.5 @min-[48rem]:border-t-0 @min-[48rem]:pt-0 @min-[48rem]:col-start-2 @min-[48rem]:row-start-1">
        <div className="relative flex flex-wrap items-baseline gap-2" data-inline-figure>
          <Figure value={formatZar(price)} size="figure" className="text-ink" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={unit}
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -4 }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="text-callout text-ink-muted"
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

        {view === "month" && budgetZar !== undefined && (
          <BudgetMarkerBar monthlyZar={best.monthlyZar} budgetZar={budgetZar} />
        )}

        {pricing ? (
          monthly.length > 1 && (
            <p className="text-body text-ink-muted">
              {price === Math.min(...monthly) && unit === "month" ? "Lowest of " : "Compared "}
              {monthly.length} plans. The highest is {formatZar(Math.max(...monthly))} a month.
            </p>
          )
        ) : (
          <OptionSpreadStrip
            offers={summary.offers}
            bestId={best.productId}
            annual={hasAnnual && view === "year"}
          />
        )}

        {hasActions && (
          <div className="flex w-full flex-col gap-1 max-[379px]:gap-0">
            {primaryAction}
            {secondaryAction && <div className="quote-actions">{secondaryAction}</div>}
          </div>
        )}
      </div>
      {pricing && (adjustment || hasAnnual) && (
        <details className="@min-[48rem]:col-span-2">
          <summary className="cursor-pointer py-3 text-body font-semibold">
            Estimate a year of costs <CaretDown aria-hidden className="size-5 shrink-0" />
          </summary>
          {periodControl}
          {adjustment}
        </details>
      )}
      {!pricing && periodControl}
      {!pricing && adjustment && (
        <div className="min-w-0 @min-[48rem]:col-span-2" data-inline-adjustment-slot="">
          {adjustment}
        </div>
      )}

      {!pricing && (
        <div className="border-t border-line/50 pt-2 @min-[48rem]:col-span-2">
          <CatchComparison offers={summary.offers} />
        </div>
      )}

      {!pricing && summary.metrics.length > 0 && (
        <dl className="flex flex-col divide-y divide-line/50 @min-[48rem]:col-span-2">
          {summary.metrics.map((item, index) => (
            <MetricRow key={`${item.label}-${index}`} metric={item} />
          ))}
        </dl>
      )}

      {!pricing && best.highlight && (
        <p className="flex items-start gap-2 text-callout text-ink-muted @min-[48rem]:col-span-2">
          <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-verify" weight="bold" />
          <span>{keepMoneyTogether(best.highlight)}</span>
        </p>
      )}

      {pricing ? (
        <details className="@min-[48rem]:col-span-2">
          <summary className="cursor-pointer py-3 text-body font-semibold">
            How this was priced <CaretDown aria-hidden className="size-5 shrink-0" />
          </summary>
          <div className="flex flex-col gap-4">
            {best.highlight && <p>{keepMoneyTogether(best.highlight)}</p>}
            {sourceNote}
            {pricing}
          </div>
        </details>
      ) : (
        sourceNote
      )}
    </motion.section>
  );
}
