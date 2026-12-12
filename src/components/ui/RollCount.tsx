"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease } from "@/lib/motion";

/**
 * Vertical roll for a discrete count (plans/016 item 4, Squint's rolling
 * counters): the new value enters 8px in the direction of travel over
 * 200ms on the out ease, the old leaves the other way. Money never uses
 * this; it keeps the Figure digit roll. The settled value is announced
 * once from sr-only text, and reduced motion renders the plain value.
 */
export function RollCount({
  value,
  className = "",
  instant = false,
}: {
  value: number;
  className?: string;
  /** Keyboard-driven changes land without the roll (deck pager). */
  instant?: boolean;
}) {
  const reduced = useReducedMotion();
  const [previous, setPrevious] = useState(value);
  const dir = value >= previous ? 1 : -1;
  // Advance the settled value once the roll finishes (200ms), the same
  // pattern Figure uses, so rapid changes keep rolling the right way.
  useEffect(() => {
    if (previous === value) return;
    const id = setTimeout(() => setPrevious(value), duration.short * 1000);
    return () => clearTimeout(id);
  }, [value, previous]);

  if (reduced || instant) return <span className={className}>{value}</span>;

  return (
    <span className={`relative inline-flex ${className}`}>
      <span aria-hidden className="inline-flex overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: dir * 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: dir * -8, opacity: 0 }}
            transition={{ duration: duration.short, ease: ease.out }}
            className="inline-block tabular-nums"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
