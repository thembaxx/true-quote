"use client";

import { SealCheck, WarningCircle } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { Figure } from "@/components/ui/Figure";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { formatZar } from "@/lib/engine/money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
} from "@/lib/motion";

const CADENCE_LABEL = {
  month: "/ month",
  year: "/ year",
  term: "over the term",
  once: "once-off",
} as const;

const TONE = {
  emerald: "verify",
  amber: "warn",
  neutral: "ink",
} as const;

/** A single headline figure with its label and hint. Colour never carries meaning alone. */
export function MetricCard({
  label,
  value,
  amountZar,
  cadence,
  hint,
  tone = "neutral",
  variant = "card",
}: {
  label: string;
  value: string;
  /** Typed twin of `value`: when present the figure is formatted from this number. */
  amountZar?: number;
  cadence?: "month" | "year" | "term" | "once";
  hint?: string;
  tone?: "emerald" | "amber" | "neutral";
  variant?: "card" | "row";
}) {
  const reduce = useReducedMotion();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  const toneName = TONE[tone];
  // The typed amount wins over parsing the display text; the string stays as
  // the accessible rendering for turns emitted before amountZar existed.
  const displayValue =
    amountZar !== undefined
      ? cadence
        ? `${formatZar(amountZar)} ${CADENCE_LABEL[cadence]}`
        : formatZar(amountZar)
      : value;
  const isFigure = displayValue.length <= 48 && !/[.!?]\s/.test(displayValue);

  if (variant === "row") {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-baseline gap-x-4 py-2">
        <span className="min-w-0 text-footnote text-ink-muted">{label}</span>
        {isFigure ? (
          <Figure value={displayValue} size="row" tone={toneName} />
        ) : (
          <span className="max-w-[34ch] text-right text-footnote text-ink">{displayValue}</span>
        )}
      </div>
    );
  }

  return (
    <motion.article
      data-surface="card"
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="squircle flex h-full flex-col gap-3 rounded-card border border-line bg-shell px-5 py-4 shadow-rest"
    >
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-caption font-medium text-ink-subtle">{label}</p>
          {tone !== "neutral" && (
            <span
              className={
                "inline-flex shrink-0 items-center gap-1 text-caption font-semibold " +
                (tone === "emerald" ? "text-verify" : "text-warn")
              }
            >
              {tone === "emerald" ? (
                <SealCheck aria-hidden className="size-3.5" weight="fill" />
              ) : (
                <WarningCircle aria-hidden className="size-3.5" weight="fill" />
              )}
              {tone === "emerald" ? "Good" : "Watch"}
            </span>
          )}
        </div>
        {isFigure ? (
          <Figure value={displayValue} size="figure" tone={toneName} />
        ) : (
          <p className="text-pretty text-body text-ink">{displayValue}</p>
        )}
      </div>
      {hint && <p className="pb-1 text-footnote text-ink-muted">{hint}</p>}
    </motion.article>
  );
}
