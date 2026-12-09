"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { cardPress, ease, spring } from "@/lib/motion";
import { WordReveal } from "@/components/ui/WordReveal";
import { datasetScopeLine } from "@/lib/dataset-scope";
import { dispatchFillIntent } from "@/lib/refine-event";

const SUGGESTIONS = [
  {
    label: "Medical aid",
    prompt: "Compare medical aid for 2 adults and 2 children in Gauteng.",
  },
  {
    label: "Car cover",
    prompt: "Compare car cover for a car worth R250 000.",
  },
  {
    label: "Personal loan",
    prompt: "Compare a personal loan of R50 000 over 36 months.",
  },
] as const;

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.04,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.97, filter: "blur(6px)" },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.62, ease: ease.house },
  },
};

/** Reduced motion: opacity only (plans/016 item 2). */
const itemVariantsReduced = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.28, ease: ease.out },
  },
};

/** Squint deal-in for the suggestion chips (plans/016 item 2). */
const chipVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.94, filter: "blur(6px)" },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: { duration: 0.62, ease: ease.house },
  },
};

/** The headline block fades only: WordReveal already rises word by word. */
const fadeVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3, ease: ease.out },
  },
};

/** Squint unblur (plans/016 item 2): the muted second register sharpens in. */
const unblurVariants = {
  hidden: { opacity: 0, filter: "blur(12px)" },
  visible: {
    opacity: 1,
    filter: "blur(0px)",
    transition: { duration: 0.9, ease: ease.house, delay: 0.14 },
  },
};

const unblurVariantsReduced = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3, ease: ease.out },
  },
};

/**
 * The first run: decisive headline, inline composer, and three example chips
 * that fill the composer with a full worked prompt. Zero contact gate.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  const reduce = useReducedMotion();
  const items = reduce ? itemVariantsReduced : itemVariants;
  const unblur = reduce ? unblurVariantsReduced : unblurVariants;
  return (
    <motion.section
      aria-labelledby="start-heading"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col justify-center pb-16 pt-8 sm:pb-20 sm:pt-10"
    >
      <motion.div variants={fadeVariants} className="flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[16ch] text-balance text-title-1 font-semibold text-ink"
        >
          <WordReveal text="What are we comparing?" />
        </h1>
        <motion.p variants={unblur} className="mt-4 text-callout text-ink-muted">
          <span className="font-medium text-ink">Ask once.</span> Compare medical aid, cover and
          loans.
        </motion.p>
      </motion.div>

      <motion.div variants={items} className="mt-8">
        {composer}
      </motion.div>

      <motion.div
        variants={fadeVariants}
        className="mt-6 flex flex-wrap items-center justify-center gap-3"
        role="group"
        aria-label="Example comparisons"
      >
        {SUGGESTIONS.map((suggestion) => (
          <motion.button
            key={suggestion.label}
            variants={reduce ? undefined : chipVariants}
            type="button"
            aria-label={`Fill the composer with: ${suggestion.prompt}`}
            onClick={() => dispatchFillIntent(suggestion.prompt)}
            whileTap={cardPress}
            transition={spring.tactile}
            className="squircle inline-flex min-h-11 items-center rounded-full border border-line/60 bg-shell px-4 text-callout font-medium text-ink shadow-link-widget transition-colors duration-short ease-ui hover:border-edge hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {suggestion.label}
          </motion.button>
        ))}
      </motion.div>

      <motion.p
        variants={items}
        className="mx-auto mt-8 max-w-[52ch] text-pretty text-center font-mono text-caption leading-relaxed text-ink-muted"
      >
        Comparing {datasetScopeLine()} from our dated datasets. Medical rates are published scheme
        cards; the rest are indicative and labelled on every card.
      </motion.p>

      <motion.p
        variants={items}
        className="mx-auto mt-6 max-w-[52ch] text-pretty text-center font-mono text-caption leading-relaxed text-ink-muted"
      >
        No account needed · Dated datasets · The catch shown first · Nothing sent to a provider
        unless you ask
      </motion.p>

      <motion.nav
        variants={items}
        aria-label="Legal"
        className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-caption text-ink-subtle"
      >
        <Link
          href="/privacy"
          className="inline-flex min-h-11 items-center rounded-control px-1 underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Privacy Policy
        </Link>
        <span aria-hidden className="text-ink-subtle/60">
          ·
        </span>
        <Link
          href="/help"
          className="inline-flex min-h-11 items-center rounded-control px-1 underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Help
        </Link>
        <span aria-hidden className="text-ink-subtle/60">
          ·
        </span>
        <Link
          href="/data-usage"
          className="inline-flex min-h-11 items-center rounded-control px-1 underline-offset-4 transition-colors duration-short hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Data Usage
        </Link>
      </motion.nav>
    </motion.section>
  );
}
