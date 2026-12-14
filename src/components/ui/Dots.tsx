"use client";

import { useReducedMotion } from "motion/react";

/**
 * The "working" signal: three dots breathing in sequence. Static content
 * never gets dots — they appear only while a run is in flight. When the person
 * asks for reduced motion they settle into a still row, still visible, so the
 * state is readable without any movement. The breathing is a CSS loop
 * (.dots-breathe in globals.css): it runs off the main thread, which is busy
 * streaming tokens exactly while these dots are on screen.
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
        <span
          key={i}
          className={`${color} size-1.5 rounded-full ${reduced ? "opacity-70" : "dots-breathe"}`}
          style={reduced ? undefined : { animationDelay: `${i * 145}ms` }}
        />
      ))}
    </span>
  );
}
