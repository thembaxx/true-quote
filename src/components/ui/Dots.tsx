"use client";

import { motion, useReducedMotion } from "motion/react";
import { ease } from "@/lib/motion";

/**
 * The "working" signal: three dots breathing in sequence. Static content
 * never gets dots — they appear only while a run is in flight. When the person
 * asks for reduced motion they settle into a still row, still visible, so the
 * state is readable without any movement.
 */
export function Dots({
  tone = "accent",
  className = "",
}: {
  tone?: "accent" | "verify" | "ink";
  className?: string;
}) {
  const reduced = useReducedMotion();
  const color = tone === "verify" ? "bg-verify" : tone === "ink" ? "bg-ink" : "bg-accent";
  return (
    <span role="presentation" aria-hidden className={`inline-flex items-center gap-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className={`size-1.5 rounded-full ${color}`}
          animate={
            reduced ? { opacity: 0.7 } : { opacity: [0.35, 1, 0.35], scale: [0.85, 1, 0.85] }
          }
          transition={
            reduced
              ? { duration: 0 }
              : {
                  duration: 1.4,
                  ease: ease.inOut,
                  repeat: Infinity,
                  delay: i * 0.22,
                }
          }
        />
      ))}
    </span>
  );
}
