"use client";

import { Children, type ReactNode } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { motion } from "motion/react";

const COLUMN_CLASS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
};

const STAGGER_S = 0.06;
const MAX_STAGGER_STEPS = 6;
const EASE = [0.32, 0.72, 0, 1] as const;

/** Holds the empty state back so a grid that is still streaming never flashes "nothing here". */
const EMPTY_STATE_DELAY_S = 1.1;

/** Grid of comparison cards. Cards rise in one after another as the stream delivers them. */
export function SectionGrid({
  title,
  subtitle,
  columns,
  children,
}: {
  title: string;
  subtitle?: string;
  columns: number;
  children?: ReactNode;
}) {
  const items = Children.toArray(children);

  return (
    <section aria-label={title} className="flex w-full flex-col gap-4">
      <header className="px-1">
        <h2 className="text-heading font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-meta text-ink-subtle">{subtitle}</p>}
      </header>

      {items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: EMPTY_STATE_DELAY_S, duration: 0.35, ease: EASE }}
          className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-line bg-muted/30 p-5"
        >
          <span
            aria-hidden
            className="grid size-10 place-items-center rounded-full bg-accent/10 text-accent"
          >
            <MagnifyingGlass className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-title font-semibold text-ink">Nothing matched in this range</p>
            <p className="max-w-[44ch] text-meta text-ink-muted">
              Widen the budget or drop a filter and the options fill in. Nothing sits behind a paywall.
            </p>
          </div>
        </motion.div>
      ) : (
        <div className={`grid gap-4 ${COLUMN_CLASS[columns] ?? COLUMN_CLASS[1]}`}>
          {Children.map(items, (child, i) => (
            <motion.div
              className="h-full"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                type: "spring",
                stiffness: 320,
                damping: 34,
                delay: Math.min(i, MAX_STAGGER_STEPS) * STAGGER_S,
              }}
            >
              {child}
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
