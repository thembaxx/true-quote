"use client";

import { PencilSimpleLine, PhoneX, Scales, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { PressButton } from "@/components/ui/PressButton";

const EASE = [0.32, 0.72, 0, 1] as const;

const PROMISES = [
  { icon: Scales, label: "Side by side", hint: "Prices from the same rate tables, cheapest first." },
  { icon: WarningCircle, label: "Fine print first", hint: "The catch under each price, not buried in a PDF." },
  { icon: PhoneX, label: "No call centre", hint: "One callback, and only if you tick the box." },
] as const;

/** First run: the results area still has nothing in it, so it explains itself and points at the composer. */
export function EmptyState({ onStart }: { onStart: () => void }) {
  return (
    <motion.section
      aria-label="Getting started"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"
        >
          <Scales className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-title font-semibold text-ink">Start with one sentence</h2>
          <p className="max-w-[46ch] text-meta text-ink-muted">
            Who is covered, what you drive, or what you need to borrow. The comparison builds here while it streams in.
          </p>
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-3">
        {PROMISES.map(({ icon: Icon, label, hint }) => (
          <li key={label} className="flex flex-col gap-1.5 rounded-lg bg-muted/60 p-3">
            <span className="flex items-center gap-1.5 text-caption font-semibold uppercase tracking-[0.08em] text-ink-subtle">
              <Icon aria-hidden className="size-3.5 shrink-0 text-accent" />
              {label}
            </span>
            <span className="text-meta text-ink-muted">{hint}</span>
          </li>
        ))}
      </ul>

      <PressButton variant="outline" onClick={onStart} className="self-start">
        <PencilSimpleLine aria-hidden className="size-4" />
        Describe what you need
      </PressButton>
    </motion.section>
  );
}
