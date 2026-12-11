"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Bank, Car, Heartbeat } from "@phosphor-icons/react";
import { cardPress, spring, staggerDelay } from "@/lib/motion";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { EmptyCollage } from "@/components/ui/EmptyCollage";
import { WordReveal } from "@/components/ui/WordReveal";

const SUGGESTION_ICONS = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
} as const;

/**
 * Quiet Swiss entry hero on warm alabaster: provenance trace, editorial
 * headline, elevated paper composer, and crisp hairline prompt ledger rows.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  const reduce = useReducedMotion();
  const rise = (index: number) =>
    reduce
      ? { initial: false as const }
      : {
          initial: { opacity: 0, y: 8 },
          transition: { ...spring.gentle, delay: staggerDelay(index) },
        };

  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[38rem] flex-1 flex-col justify-center pb-8 pt-2 sm:pb-12 sm:pt-6"
    >
      <div className="relative flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[20ch] text-balance text-large-title font-normal text-ink"
        >
          <WordReveal text="A smarter way to compare." />
        </h1>
        <motion.p
          {...rise(1)}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 max-w-[46ch] text-body text-ink-muted"
        >
          Medical aid, car cover and personal loans, side by side. See the catch first.
        </motion.p>
      </div>

      <motion.div {...rise(2)} animate={{ opacity: 1, y: 0 }} className="relative mt-6 sm:mt-7">
        {composer}
      </motion.div>

      <div role="group" aria-label="Example comparisons" className="relative mt-5">
        <motion.div
          {...rise(3)}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 px-1"
        >
          <EmptyCollage />
          <span className="flex flex-col gap-1.5">
            <span className="block text-footnote font-semibold leading-none text-ink">
              Start from an example
            </span>
            <span className="block text-caption text-ink-muted">
              Tap one and it fills the box above. Nothing sends until you do.
            </span>
          </span>
        </motion.div>
        <div className="squircle mt-5 flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-shell shadow-rest">
          {ENTRY_SUGGESTIONS.map((suggestion, index) => {
            const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
            return (
              <motion.button
                key={suggestion.id}
                type="button"
                aria-label={`Fill the composer with: ${suggestion.prompt}`}
                onClick={() => dispatchFillIntent(suggestion.prompt)}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                whileTap={cardPress}
                transition={{ ...spring.snappy, delay: staggerDelay(index + 3) }}
                className="group inline-flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <span
                  aria-hidden
                  className="squircle grid size-8 shrink-0 place-items-center rounded-xs bg-inset text-ink-muted transition-colors duration-micro group-hover:text-accent"
                >
                  {SuggestionIcon ? <SuggestionIcon aria-hidden className="size-4.5" /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start min-[480px]:flex-row min-[480px]:items-baseline min-[480px]:gap-2.5">
                  <span className="shrink-0 text-callout font-medium text-ink">
                    {suggestion.label}
                  </span>
                  <span className="min-w-0 text-micro text-ink-muted min-[480px]:truncate">
                    {suggestion.detail}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-4 shrink-0 text-ink-subtle transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                  weight="bold"
                />
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
