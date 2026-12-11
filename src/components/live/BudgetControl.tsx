"use client";

import { formatZar } from "@/lib/engine/money";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { press, spring } from "@/lib/motion";

/**
 * The budget verdict for one option row. An absent verdict means the person
 * gave no budget — the row says so instead of claiming a budget it invented.
 */
export function budgetSubtitle(withinBudget: boolean | undefined): string {
  if (withinBudget === undefined) return "No budget set";
  return withinBudget ? "Within budget" : "Over your budget";
}

/**
 * Budget entry for a What-if panel. Unset until the person turns it on: a
 * budget they never stated must never mark the options. Turning it on seeds
 * the slider at `suggested` — a starting point they move, not a verdict.
 */
export function BudgetControl({
  budget,
  onChange,
  min,
  max,
  step = 100,
  suggested,
}: {
  budget: number | null;
  onChange: (budget: number | null) => void;
  min: number;
  max: number;
  step?: number;
  /** The value the slider starts at when the person enables a budget. */
  suggested: number;
}) {
  const reduceMotion = useReducedMotion();
  const swapInitial = reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 };
  const swapExit = reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 };

  // Off <-> on crossfades under popLayout while the layout wrapper springs
  // the height between the toggle row and the slider block, so enabling or
  // removing a budget no longer teleports the panel content below it.
  return (
    <motion.div layout transition={{ layout: { ...spring.gentle } }}>
      <AnimatePresence initial={false} mode="popLayout">
        {budget === null ? (
          <motion.div
            key="off"
            initial={swapInitial}
            animate={{ opacity: 1, y: 0 }}
            exit={swapExit}
            transition={spring.gentle}
          >
            <Toggle
              checked={false}
              onChange={(checked) => {
                if (checked) onChange(suggested);
              }}
              label="Monthly budget"
              description="No budget set. Turn this on to mark options against your own budget."
              trailing="Off"
            />
          </motion.div>
        ) : (
          <motion.div
            key="on"
            initial={swapInitial}
            animate={{ opacity: 1, y: 0 }}
            exit={swapExit}
            transition={spring.gentle}
            className="flex flex-col"
          >
            <Slider
              label="Monthly budget"
              value={budget}
              min={min}
              max={max}
              step={step}
              onChange={onChange}
              format={formatZar}
              numeric
            />
            <motion.button
              type="button"
              onClick={() => onChange(null)}
              whileTap={press}
              transition={spring.snappy}
              aria-label={`Remove the ${formatZar(budget)} a month budget`}
              className="inline-flex min-h-11 items-center self-start rounded-control px-1 text-caption font-medium text-ink-muted transition-[color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Remove budget
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
