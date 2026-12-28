"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { iconSwap } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Two glyphs, one cell. Both stay mounted in the same grid cell so the slot
 * never resizes; the arriving glyph fades in from blur + scale, the leaving
 * one leaves faster. Reduced motion or keyboard-initiated changes swap in place.
 */
export function IconSwap({
  active,
  on,
  off,
  instant = false,
  className = "",
}: {
  /** When false the off glyph shows; when true the on glyph shows. */
  active: boolean;
  on: ReactNode;
  off: ReactNode;
  /** Skip the handoff (reduced motion, keyboard selection). */
  instant?: boolean;
  className?: string;
}) {
  const enter = instant ? { duration: 0 } : iconSwap.enter;
  const leave = instant ? { duration: 0 } : iconSwap.leave;
  return (
    <span aria-hidden="true" className={cn("grid place-items-center", className)}>
      <motion.span
        className="col-start-1 row-start-1 inline-flex"
        initial={false}
        animate={active ? iconSwap.hidden : iconSwap.shown}
        transition={active ? leave : enter}
      >
        {off}
      </motion.span>
      <motion.span
        className="col-start-1 row-start-1 inline-flex"
        initial={false}
        animate={active ? iconSwap.shown : iconSwap.hidden}
        transition={active ? enter : leave}
      >
        {on}
      </motion.span>
    </span>
  );
}
