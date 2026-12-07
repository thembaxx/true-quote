"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ease } from "@/lib/motion";

const SUGGESTIONS = [
  {
    label: "Medical aid",
    prompt:
      "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    label: "Car cover",
    prompt:
      "Compare car insurance for a R380 000 car. I am 31 and want comprehensive cover.",
  },
  {
    label: "Personal loan",
    prompt: "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
  },
] as const;

/**
 * The first run: one question, the composer, and three plain starting points.
 * No aside, no priced teasers. The composer is inline here and docks to the
 * bottom after the first send.
 */
export function EmptyState({
  onPick,
  composer,
}: {
  onPick: (prompt: string) => void;
  composer: ReactNode;
}) {
  return (
    <motion.section
      aria-labelledby="start-heading"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: ease.out }}
      className="mx-auto flex w-full max-w-[46rem] flex-1 flex-col justify-center pb-16 pt-6 sm:pb-24"
    >
      <h1
        id="start-heading"
        className="text-balance text-center text-title-1 font-medium tracking-[-0.035em] text-ink"
      >
        What are we comparing?
      </h1>
      <p className="mx-auto mt-3 max-w-[42ch] text-center text-body text-ink-muted">
        One sentence is enough. You get the rate, the catch and the receipt.
      </p>

      <div className="mt-8">{composer}</div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion.label}
            type="button"
            onClick={() => onPick(suggestion.prompt)}
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-footnote font-medium text-ink-muted transition-colors duration-short hover:border-edge hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {suggestion.label}
          </button>
        ))}
      </div>
    </motion.section>
  );
}
