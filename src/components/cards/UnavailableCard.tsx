"use client";

import { Compass } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { spring } from "@/lib/motion";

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

  return (
    <motion.article
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={spring.gentle}
      className="squircle flex w-full flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-3 shadow-link-widget"
    >
      <div className="flex items-start gap-3.5 rounded-row bg-inset px-4 py-3.5">
        <span
          aria-hidden
          className="grid size-14 shrink-0 place-items-center rounded-tile bg-muted text-ink-subtle"
        >
          <Compass aria-hidden className="size-6" weight="duotone" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-pretty text-title-3 font-semibold text-ink">{title}</h3>
          <p className="text-pretty break-words text-body leading-relaxed text-ink-muted">
            {reason}
          </p>
        </div>
      </div>

      {canStill && (
        <div className="rounded-row bg-inset px-4 py-3.5">
          <p className="text-caption font-semibold text-ink-subtle">What I can still do</p>
          <p className="mt-1.5 text-pretty break-words text-body leading-relaxed text-ink">
            {canStill}
          </p>
        </div>
      )}

      {nextStep && (
        <p className="break-words px-2 pb-1 text-footnote leading-relaxed text-ink-subtle">
          {nextStep}
        </p>
      )}
    </motion.article>
  );
}
