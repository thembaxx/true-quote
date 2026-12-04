"use client";

import { PencilSimpleLine, Receipt } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { PressButton } from "@/components/ui/PressButton";

const EASE = [0.32, 0.72, 0, 1] as const;

const PROMISES = [
  { label: "Side by side", hint: "Prices from the same rate tables, cheapest first." },
  { label: "Fine print first", hint: "The catch under each price, not buried in a PDF." },
  { label: "No call centre", hint: "One callback, and only if you tick the box." },
] as const;

/** First run: the results area still has nothing in it, so it explains itself and points at the composer. */
export function EmptyState({ onStart }: { onStart: () => void }) {
  return (
    <motion.section
      aria-label="Getting started"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <motion.span
          aria-hidden
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.06, type: "spring", stiffness: 360, damping: 26 }}
          className="grid size-11 shrink-0 place-items-center rounded-control border border-accent/40 bg-accent-soft text-accent"
        >
          <Receipt className="size-5" />
        </motion.span>
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow text-ink-subtle">How it works</p>
          <h2 className="font-serif text-heading text-ink">Start with one sentence</h2>
          <p className="max-w-[46ch] text-meta text-ink-muted">
            Who is covered, what you drive, or what you need to borrow. The comparison builds here while it streams in.
          </p>
        </div>
      </div>

      <ul className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3 sm:gap-5">
        {PROMISES.map(({ label, hint }, index) => (
          <li key={label} className="flex flex-col gap-1.5">
            <span className="flex items-baseline gap-1.5">
              <span className="font-mono text-[0.625rem] leading-none text-ink-subtle/55">
                0{index + 1}
              </span>
              <span className="eyebrow text-ink-subtle">{label}</span>
            </span>
            <span className="text-meta text-ink-muted">{hint}</span>
          </li>
        ))}
      </ul>

      {/* The composer is already at hand on a phone; the duplicate call to action only
          crowds the card and competes with it. */}
      <div className="hidden sm:block">
        <PressButton variant="outline" onClick={onStart}>
          <PencilSimpleLine aria-hidden className="size-4" />
          Describe what you need
        </PressButton>
      </div>
    </motion.section>
  );
}
