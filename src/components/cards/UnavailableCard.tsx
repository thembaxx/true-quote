"use client";

import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  press,
  spring,
} from "@/lib/motion";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";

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
  const reduce = useAppReducedMotion();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;

  return (
    <motion.article
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="flex w-full flex-col gap-3 text-body"
    >
      <div className="gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-pretty text-title-3 font-semibold text-ink">{title}</h3>
          <p className="text-pretty break-words text-body text-ink-muted">{reason}</p>
        </div>
      </div>

      {canStill && (
        <div className="pt-4">
          <p className="text-caption font-semibold text-ink-subtle">What I can still do</p>
          <p className="mt-1.5 text-pretty break-words text-body text-ink">{canStill}</p>
        </div>
      )}

      {nextStep && <p className="break-words pb-1 text-footnote text-ink-muted">{nextStep}</p>}

      <motion.button
        type="button"
        onClick={() => document.getElementById("intent")?.focus()}
        whileTap={press}
        transition={spring.snappy}
        className="mx-1 mb-1 inline-flex min-h-11 items-center self-start rounded-control px-1 text-footnote font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Ask something else
      </motion.button>
    </motion.article>
  );
}
