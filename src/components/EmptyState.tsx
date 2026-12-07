"use client";

import type { ReactNode } from "react";
import { ArrowRight, Car, Coins, Heartbeat } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { cardPress, ease, spring } from "@/lib/motion";

const SUGGESTIONS = [
  {
    label: "Medical aid",
    meta: "Age 40 · 2 children · R3 500/mo",
    icon: Heartbeat,
    prompt:
      "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    label: "Car cover",
    meta: "R380 000 vehicle · age 31",
    icon: Car,
    prompt:
      "Compare car insurance for a R380 000 car. I am 31 and want comprehensive cover.",
  },
  {
    label: "Personal loan",
    meta: "R50 000 · 36 months · NCA fees",
    icon: Coins,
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
 * The first run: decisive headline, inline composer, and three tactile scenario
 * launchers. Zero contact gate, zero pill clutter, immediate path into the math.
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
      className="mx-auto flex w-full max-w-[48rem] flex-1 flex-col justify-center pb-12 pt-6 sm:pb-16"
    >
      <motion.div variants={itemVariants} className="flex flex-col items-center text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
          South African quote desk · 2025 rates
        </p>
        <h1
          id="start-heading"
          className="mt-3 max-w-[16ch] text-balance text-[clamp(2.25rem,4.4vw,3.35rem)] font-semibold leading-[1.04] tracking-[-0.038em] text-ink"
        >
          What are we comparing?
        </h1>
        <p className="mx-auto mt-3.5 max-w-[48ch] text-pretty text-callout leading-relaxed text-ink-muted">
          Ask once in plain English. Get deterministic medical aid, car cover, and loan quotes with
          the catch upfront.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="mt-8">
        {composer}
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        role="group"
        aria-label="Example comparisons"
      >
        {SUGGESTIONS.map((suggestion) => {
          const Icon = suggestion.icon;
          return (
            <motion.button
              key={suggestion.label}
              type="button"
              onClick={() => onPick(suggestion.prompt)}
              whileHover={{ y: -2 }}
              whileTap={cardPress}
              transition={spring.tactile}
              className="card-specular group flex min-h-[5.5rem] flex-col justify-between gap-2.5 rounded-card border border-line bg-surface p-4 text-left transition-colors duration-short ease-ui hover:border-edge hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="grid size-8 place-items-center rounded-[10px] border border-line bg-canvas text-accent transition-colors duration-short group-hover:border-accent/40 group-hover:bg-accent-soft">
                  <Icon aria-hidden className="size-4" weight="duotone" />
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-3.5 text-ink-subtle transition-transform duration-short ease-ui group-hover:translate-x-0.5 group-hover:text-ink"
                />
              </div>
              <div className="min-w-0">
                <span className="block text-callout font-semibold tracking-[-0.015em] text-ink">
                  {suggestion.label}
                </span>
                <span className="mt-0.5 block truncate text-caption text-ink-muted">
                  {suggestion.meta}
                </span>
              </div>
            </motion.button>
          );
        })}
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-caption text-ink-subtle"
      >
        <span>Deterministic rate tables</span>
        <span aria-hidden>·</span>
        <span>Fine print on every card</span>
        <span aria-hidden>·</span>
        <span>No phone number required</span>
      </motion.div>
    </motion.section>
  );
}
