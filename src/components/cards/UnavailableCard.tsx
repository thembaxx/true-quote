"use client";

import { motion, useReducedMotion } from "motion/react";
import { cardExit, press, spring } from "@/lib/motion";
import { useDeckLayoutTransitions } from "@/components/deck-context";
import { EmptyCollage } from "@/components/ui/EmptyCollage";

/**
 * A quiet notice for a question the desk cannot answer with the data or tools it
 * has. It states the gap, never a figure, and offers what is still possible. A
 * failed or stopped run is the app's own error surface, not this card.
 */
export function UnavailableCard({
  title,
  reason,
  canStill,
  nextStep,
}: {
  title: string;
  reason: string;
  canStill?: string;
  nextStep?: string;
}) {
  const reduce = useReducedMotion();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;

  return (
    <motion.article
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      className="flex w-full flex-col gap-3 rounded-card border border-line bg-shell px-5 py-4 shadow-rest"
    >
      <div className="flex items-start gap-3.5">
        <EmptyCollage />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-pretty text-title-3 font-bold text-ink">{title}</h3>
          <p className="text-pretty break-words text-body text-ink-muted">{reason}</p>
        </div>
      </div>

      {canStill && (
        <div className="border-t border-line pt-4">
          <p className="text-caption font-semibold text-ink-subtle">What I can still do</p>
          <p className="mt-1.5 text-pretty break-words text-body text-ink">{canStill}</p>
        </div>
      )}

      {nextStep && (
        <p className="break-words border-l-2 border-line-strong pb-1 pl-3 text-footnote text-ink-muted">
          {nextStep}
        </p>
      )}

      <motion.button
        type="button"
        onClick={() => document.getElementById("intent")?.focus()}
        whileTap={press}
        transition={spring.snappy}
        className="mx-1 mb-1 inline-flex min-h-11 items-center self-start rounded-control border border-line-strong bg-shell px-4 text-footnote font-medium text-ink shadow-rest transition-[border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Ask something else
      </motion.button>
    </motion.article>
  );
}
