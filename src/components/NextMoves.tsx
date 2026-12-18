"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Compass } from "@phosphor-icons/react";
import type { InlineSummary } from "@/lib/inline-result";
import { nextMoves } from "@/lib/next-moves";
import { dispatchRefineQuery } from "@/lib/refine-event";
import { useDeskBusy, useStreaming } from "@/components/streaming-context";
import { spring } from "@/lib/motion";

/**
 * The chips a finished comparison invites: a derived catch-gap or price-race
 * question (see lib/next-moves). Pressing one sends its figure-free prompt
 * through the same refine channel a RefineButton uses, so the follow-up runs
 * the intake guard and tool routing like anything typed. The row is hidden
 * entirely when the shown figures support no next move.
 */
export function NextMoves({ summary }: { summary: InlineSummary | null }) {
  const moves = useMemo(() => nextMoves(summary), [summary]);
  const streaming = useStreaming();
  const deskBusy = useDeskBusy();
  const reduceMotion = useReducedMotion();
  if (moves.length === 0) return null;

  return (
    <div className="flex w-full flex-col gap-2" role="group" aria-label="Next moves">
      <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
        <Compass aria-hidden className="size-4" />
        Next
      </span>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {moves.map((move) => (
          <motion.button
            key={move.kind}
            type="button"
            disabled={streaming || deskBusy}
            initial={reduceMotion ? false : { opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.snappy}
            onClick={() => dispatchRefineQuery(move.promptText)}
            className="inline-flex min-h-11 items-start gap-2 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-callout font-medium text-ink transition-colors duration-micro ease-strong-out active:bg-accent-soft disabled:border-line disabled:text-ink-faint [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {move.label}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
