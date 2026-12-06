"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A figure that counts to its value once it arrives, then tweens to a new
 * value. The reference desk counts every price in; the final string is always
 * in the accessibility tree, so a screen reader never hears the frames.
 */
export function CountUp({
  value,
  format,
  className = "",
  duration = 800,
}: {
  value: number;
  /** Formatter for every frame; keep it stable (a module-level function). */
  format: (value: number) => string;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | null>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = previous.current ?? 0;

    if (reduced || from === value || !Number.isFinite(value)) {
      el.textContent = format(value);
      previous.current = value;
      return;
    }

    const startedAt = performance.now();
    let frame = 0;
    let cancelled = false;
    const tick = (now: number) => {
      if (cancelled) return;
      // The first animation frame can carry a timestamp from before the effect
      // started, so the floor keeps the first painted figure at the start value.
      const progress = Math.min(Math.max((now - startedAt) / duration, 0), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = format(from + (value - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        el.textContent = format(value);
        // Only a finished tween becomes the next tween's starting point, so a
        // cancelled effect (Strict Mode's first mount, or an interrupted tween)
        // still counts from zero instead of jumping to the target.
        previous.current = value;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [value, format, duration, reduced]);

  return (
    <span className={className}>
      <span ref={ref} aria-hidden>
        {format(value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
