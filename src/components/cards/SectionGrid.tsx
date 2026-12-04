"use client";

import { Children, type ReactNode } from "react";
import { motion } from "motion/react";

const COLUMN_CLASS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
};

const STAGGER_S = 0.06;
const MAX_STAGGER_STEPS = 6;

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
  return (
    <section aria-label={title} className="flex w-full flex-col gap-3">
      <header className="px-1">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {subtitle && <p className="text-sm text-ink-subtle">{subtitle}</p>}
      </header>
      <div className={`grid gap-3 ${COLUMN_CLASS[columns] ?? COLUMN_CLASS[1]}`}>
        {Children.map(children, (child, i) => (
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
    </section>
  );
}
