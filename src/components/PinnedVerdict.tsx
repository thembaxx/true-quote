"use client";

import { ArrowUpRight, SlidersHorizontal, TrendDown, TrendUp } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CatchText } from "@/components/ui/CatchText";
import { Figure } from "@/components/ui/Figure";
import { formatZar } from "@/lib/engine/money";
import { duration, ease, press, spring } from "@/lib/motion";
import type { TurnChange, TurnSummary } from "@/lib/turn-summary";
import { Tooltip } from "@/components/ui/Tooltip";

function shortHeadlineLabel(label: string) {
  return label
    .replace("Cheapest annual cost of care", "Cheapest annual care")
    .replace("Cheapest annual premium", "Cheapest")
    .replace("Cheapest-line household total", "Household floor")
    .replace("Expected annual care gap", "Annual care gap")
    .replace("Lowest cost of credit", "Lowest credit cost");
}

/** Below 360px the figure, cadence and adjust button leave the label under
 * 90px: even the short label ellipsised ("Cheapest annual…"), so the
 * narrowest phones get the one word the basis line then expands. */
function tinyHeadlineLabel(label: string) {
  return shortHeadlineLabel(label)
    .replace("Cheapest annual care", "Cheapest")
    .replace("Annual care gap", "Care gap")
    .replace("Lowest credit cost", "Lowest cost");
}

/**
 * The verdict that stays in reach: one crisp 44px pill above the composer
 * (Link pill treatment, matching the floating desk header). Clicking the
 * verdict smoothly jumps back to the turn; the figure rolls live.
 */
export function PinnedVerdict({
  summary,
  change,
  onWhatIf,
  onJump,
}: {
  summary: TurnSummary;
  /** Like-for-like difference from the previous comparison, when one exists. */
  change?: TurnChange | null;
  onWhatIf?: () => void;
  onJump: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const blurMask = reduceMotion ? "blur(0px)" : "blur(2px)";
  return (
    <div
      data-material="surface"
      className="relative z-30 flex flex-col justify-center rounded-row border border-line-strong border-l-4 border-l-accent bg-shell px-3.5 shadow-rest"
    >
      <div className="flex items-center gap-3">
        <Tooltip label="Back to this comparison">
          <motion.button
            type="button"
            onClick={onJump}
            aria-label={`Back to the turn: ${summary.headlineLabel} ${formatZar(summary.headlineZar)} ${summary.cadence}. ${summary.basis}${change ? ` ${formatZar(change.zar)} ${change.label}.` : ""}`}
            whileTap={press}
            transition={spring.snappy}
            className="group flex min-h-11 min-w-0 flex-1 items-baseline gap-2.5 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {/* Wraps to two lines on narrow phones instead of truncating:
                "Cheapest …" hid the very label the figure belongs to at
                320px, where figure + cadence + adjust button leave the
                label barely 110px. The dock height is measured, so the
                second line is absorbed by the bottom padding. */}
            <span className="line-clamp-2 min-w-0 text-caption font-medium text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink group-focus-visible:text-ink">
              <span className="min-[360px]:hidden">{tinyHeadlineLabel(summary.headlineLabel)}</span>
              <span className="hidden min-[360px]:inline min-[480px]:hidden">
                {shortHeadlineLabel(summary.headlineLabel)}
              </span>
              <span className="hidden min-[480px]:inline">{summary.headlineLabel}</span>
            </span>
            <Figure
              value={formatZar(summary.headlineZar)}
              size="row"
              className="shrink-0 text-ink"
            />
            <span className="shrink-0 text-caption text-ink-muted">{summary.cadence}</span>
            <ArrowUpRight
              aria-hidden
              className="ml-auto hidden size-3.5 shrink-0 self-center text-ink-subtle transition-transform duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5 group-focus-visible:text-ink sm:inline"
            />
          </motion.button>
        </Tooltip>

        {onWhatIf && (
          <Tooltip label="Adjust details. Recomputes on this device; nothing is sent">
            <motion.button
              type="button"
              onClick={onWhatIf}
              aria-label="Adjust details"
              whileTap={press}
              transition={spring.snappy}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 border-l border-line pl-3 text-caption font-semibold text-accent transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              <span className="hidden min-[480px]:inline">Adjust details</span>
            </motion.button>
          </Tooltip>
        )}
      </div>
      {/* The basis travels with the figure on every width: a pinned number
          never floats free of what it includes. Set in the catch colour and
          weight (material terms), so what the figure leaves out cannot be
          skimmed past under it. It wraps to at most two
          lines rather than truncating — what the figure leaves out is a
          material term, and the full basis also sits in the turn, in the
          button's accessible name above, and in the desk's live
          announcement. The dock height is measured by the desk, so the
          second line's height is absorbed by the bottom padding. */}
      <p className="line-clamp-2 pb-2 text-caption font-medium text-catch">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={summary.basis}
            initial={{ opacity: 0, y: 3, filter: blurMask }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -3, filter: blurMask }}
            transition={{ duration: duration.micro, ease: ease.out }}
            className="block"
          >
            <CatchText text={summary.basis} />
          </motion.span>
        </AnimatePresence>
      </p>
      <AnimatePresence initial={false}>
        {change && (
          <motion.div
            key="change"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: spring.snappy }}
            transition={spring.gentle}
          >
            <p className="flex items-center gap-1.5 pb-2 text-caption">
              {change.tone === "gain" ? (
                <TrendDown aria-hidden className="size-3.5 shrink-0 text-verify" weight="bold" />
              ) : (
                <TrendUp aria-hidden className="size-3.5 shrink-0 text-warn" weight="bold" />
              )}
              <Figure
                value={formatZar(change.zar)}
                size="row"
                tone={change.tone === "gain" ? "verify" : "warn"}
                className="shrink-0"
              />
              <span className="text-ink-muted">{change.label}</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
