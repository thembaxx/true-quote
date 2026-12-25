"use client";

import { motion, useScroll, useSpring } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";

/**
 * Quiet 2px reading progress hairline anchored along the bottom edge of a
 * sticky header. Driven directly on the compositor via transform: scaleX.
 */
export function ScrollProgressBar({ visible = true }: { visible?: boolean }) {
  const reduce = useAppReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    restDelta: 0.001,
  });

  if (!visible || reduce) return null;

  return (
    <motion.span
      aria-hidden
      data-scroll-progress=""
      style={{ scaleX }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-accent/55"
    />
  );
}
