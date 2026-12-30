"use client";

import { ScenarioContext } from "./useLiveDraft";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { motion } from "motion/react";
import { press, spring } from "@/lib/motion";

/**
 * Set by the phone sheet variant: inside a sheet the pinned verdict cannot
 * keep the headline in view (it sits behind the sheet), so the summary row
 * sticks under the sheet header while the controls scroll beneath it.
 * Inline on desktop the summary stays in flow, as before.
 */
export const WhatIfStickySummaryContext = createContext(false);

/**
 * The what-if controls: the sliders and a one-line summary of the selected
 * option, in the same surface as the answer. No sticky rail inline; the
 * pinned verdict keeps the headline in view there. In a sheet the summary
 * row sticks instead (see the context above).
 */
export function WhatIfControls({
  summary,
  onReset,
  pending = false,
  changed = false,
  resetLabel = "Reset to starting value",
  children,
}: {
  summary?: ReactNode;
  pending?: boolean;
  /** True when any control differs from the figures this turn was priced with. */
  changed?: boolean;
  /** Restores the sliders to the values the turn was priced with. */
  onReset?: () => void;
  resetLabel?: string;
  children: ReactNode;
}) {
  const branch = useContext(ScenarioContext);
  useLayoutEffect(() => {
    branch?.remember(pending ? null : summary);
  }, [branch, pending, summary]);
  const stickySummary = useContext(WhatIfStickySummaryContext);
  const savedSummary = useRef<ReactNode>(summary);
  useEffect(() => {
    if (savedSummary.current === null || savedSummary.current === undefined) {
      savedSummary.current = summary;
    }
  }, [summary]);
  return (
    <div className="flex flex-col gap-4 rounded-card bg-shell px-4 py-4 sm:p-5">
      {(summary || onReset) && (
        <div
          className={
            stickySummary
              ? // top-69px clears the sheet's sticky header (44px close row +
                // py-3 + hairline, measured); negative margins bleed the
                // summary background to the card edges inside that padding.
                "sticky top-[69px] z-10 -mx-4 -mt-4 flex items-start justify-between gap-3 border-b border-line bg-shell px-4 pb-3 pt-4 sm:-mx-5 sm:-mt-5 sm:px-5 sm:pt-5"
              : "flex items-start justify-between gap-3 border-b border-line pb-3"
          }
        >
          {summary && (
            <div className="min-w-0 text-callout text-ink-muted">{summary}</div>
          )}
          {onReset && (
            <motion.button
              type="button"
              onClick={onReset}
              whileTap={press}
              transition={spring.snappy}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-control px-1.5 text-caption font-medium text-ink-muted transition-[color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowCounterClockwise aria-hidden className="size-3.5" />
              {resetLabel}
            </motion.button>
          )}
        </div>
      )}
      {changed && savedSummary.current != null && (
        <p className="text-callout text-ink-muted">
          <span className="font-medium text-ink-subtle">Starting figures: </span>
          {savedSummary.current}
        </p>
      )}
      {/* Explicit single column below sm: a bare `grid` sizes its implicit
          column to the widest child's max-content (a slider's numeric
          entry), pushing stepper + buttons past the card edge on phones. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">{children}</div>
    </div>
  );
}
