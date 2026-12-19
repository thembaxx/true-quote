"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { InlineSummary } from "@/lib/inline-result";
import { nextMoves } from "@/lib/next-moves";
import { dispatchRefineQuery } from "@/lib/refine-event";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { useDeskBusy, useStreaming } from "@/components/streaming-context";
import { duration, ease, press } from "@/lib/motion";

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
  const reduceMotion = useAppReducedMotion();
  if (moves.length === 0) return null;

  return (
    <div className="w-full max-w-wide" role="group" aria-label="Next moves">
      <span className="block pb-2 text-callout font-semibold tracking-tight text-ink">
        Ask a follow-up
      </span>
      <div className="divide-y divide-line border-y border-line">
        {moves.map((move, index) => (
          <motion.button
            key={move.kind}
            type="button"
            disabled={streaming || deskBusy}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: duration.short, ease: ease.out, delay: index * 0.045 }}
            whileTap={reduceMotion || streaming || deskBusy ? undefined : press}
            onClick={() => dispatchRefineQuery(move.promptText)}
            className="group -mx-2.5 flex min-h-12 w-[calc(100%+1.25rem)] items-center justify-between gap-3 rounded-row px-2.5 py-2.5 text-left text-callout text-ink transition-colors duration-micro ease-ui enabled:active:bg-accent-soft disabled:text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset/70 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="min-w-0 wrap-anywhere text-pretty">{move.label}</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-colors duration-micro ease-ui group-disabled:bg-inset group-disabled:text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:group-enabled:group-hover:bg-accent-fill [@media(hover:hover)_and_(pointer:fine)]:group-enabled:group-hover:text-on-accent">
              <ArrowUpRight
                aria-hidden
                weight="bold"
                className="size-4 motion-safe:transition-transform duration-micro ease-ui motion-safe:group-enabled:group-hover:translate-x-0.5 motion-safe:group-enabled:group-hover:-translate-y-0.5"
              />
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
