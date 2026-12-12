"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { duration as durationTokens, ease } from "@/lib/motion";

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
  duration = durationTokens.long * 1000,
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
    // Sample the house ease.out curve directly (Newton-Raphson on the
    // cubic, the same sampler SectionGrid's glide uses) so the count rides
    // the one easing voice instead of a private cubic polynomial.
    const [p1x, p1y, p2x, p2y] = ease.out;
    const sampleEase = (t: number) => {
      let u = t;
      for (let k = 0; k < 5; k++) {
        const mu = 1 - u;
        const x = 3 * mu * mu * u * p1x + 3 * mu * u * u * p2x + u * u * u - t;
        const dx = 3 * mu * mu * p1x + 6 * mu * u * (p2x - p1x) + 3 * u * u * (1 - p2x);
        if (Math.abs(x) < 1e-4 || Math.abs(dx) < 1e-5) break;
        u = Math.max(0, Math.min(1, u - x / dx));
      }
      const mu = 1 - u;
      return 3 * mu * mu * u * p1y + 3 * mu * u * u * p2y + u * u * u;
    };
    const tick = (now: number) => {
      if (cancelled) return;
      // The first animation frame can carry a timestamp from before the effect
      // started, so the floor keeps the first painted figure at the start value.
      const progress = Math.min(Math.max((now - startedAt) / duration, 0), 1);
      const eased = sampleEase(progress);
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
