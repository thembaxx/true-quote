"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { cardPress, ease, spring } from "@/lib/motion";
import { ProviderMarquee } from "@/components/ui/ProviderMarquee";
import { WordReveal } from "@/components/ui/WordReveal";
import { datasetScopeLine } from "@/lib/dataset-scope";

const SUGGESTIONS = [
  {
    label: "Medical aid",
    prompt: "Compare medical aid for my family.",
  },
  {
    label: "Car cover",
    prompt: "Compare car cover for my car.",
  },
  {
    label: "Personal loan",
    prompt: "Compare personal loan options.",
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

/** The headline block fades only: WordReveal already rises word by word. */
const fadeVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3, ease: ease.out },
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
      <motion.div variants={fadeVariants} className="flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[16ch] text-balance font-serif text-[clamp(2.25rem,4.4vw,3.35rem)] font-normal leading-[1.04] tracking-[-0.02em] text-ink"
        >
          <WordReveal text="What are we comparing?" />
        </h1>
        <p className="mt-4 text-callout leading-relaxed text-ink-muted">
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
            whileTap={cardPress}
            transition={spring.tactile}
            className="squircle inline-flex min-h-11 items-center rounded-full border border-line/60 bg-shell px-4 text-callout font-medium text-ink shadow-link-widget transition-colors duration-short ease-ui hover:border-edge hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {suggestion.label}
          </motion.button>
        ))}
      </motion.div>

      <motion.p
        variants={itemVariants}
        className="mx-auto mt-6 max-w-[52ch] text-pretty text-center text-footnote leading-relaxed text-ink-muted"
      >
        Comparing {datasetScopeLine()} from our dated datasets. Medical rates are published scheme
        cards; the rest are indicative and labelled on every card.
      </motion.p>

      <motion.div variants={itemVariants} className="mt-10">
        <ProviderMarquee />
      </motion.div>

      <motion.nav
        variants={itemVariants}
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
