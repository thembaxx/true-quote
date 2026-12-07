"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cardPress, ease, spring } from "@/lib/motion";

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

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.44, ease: ease.out },
  },
};

/**
 * The first run: decisive headline, inline composer, and three scenario badges.
 * Zero contact gate, immediate path into the math.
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
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col justify-center pb-16 pt-8 sm:pb-20 sm:pt-10"
    >
      <motion.div variants={itemVariants} className="flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[16ch] text-balance text-[clamp(2.25rem,4.4vw,3.35rem)] font-semibold leading-[1.04] tracking-[-0.038em] text-ink"
        >
          What are we comparing?
        </h1>
        <p className="mt-3.5 text-callout leading-relaxed text-ink-muted">
          Ask once. Compare medical aid, cover and loans.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="mt-8">
        {composer}
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="mt-6 flex flex-wrap items-center justify-center gap-3"
        role="group"
        aria-label="Example comparisons"
      >
        {SUGGESTIONS.map((suggestion) => (
          <motion.button
            key={suggestion.label}
            type="button"
            onClick={() => onPick(suggestion.prompt)}
            whileHover={{ y: -1 }}
            whileTap={cardPress}
            transition={spring.tactile}
            className="squircle inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-callout font-medium text-ink transition-colors duration-short ease-ui hover:border-edge hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {suggestion.label}
          </motion.button>
        ))}
      </motion.div>
    </motion.section>
  );
}
