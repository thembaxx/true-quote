"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { duration, ease } from "@/lib/motion";

export type FigureSize = "hero" | "figure" | "row" | "control" | "caption";
export type FigureTone = "ink" | "accent" | "warn" | "catch" | "verify";

const SIZE: Record<FigureSize, string> = {
  hero: "text-figure-hero",
  figure: "text-figure",
  row: "text-figure-row",
  control: "text-footnote",
  caption: "text-caption",
};

const TONE_CLASS: Record<FigureTone, string> = {
  ink: "text-ink",
  accent: "text-accent",
  warn: "text-warn",
  catch: "text-catch",
  verify: "text-verify",
};

/**
 * Link's animated-amount roller (docs/research/link-by-stripe/05 §2): when a
 * digit changes, the new digit enters from 8px on the direction of travel
 * with opacity 0, settling on the bounce ease over .12s; the old digit
 * leaves the opposite way. Changed digits stagger by 35ms, capped so the
 * whole roll settles in ~260ms: while a What-if slider scrubs, the readout
 * must never lag seconds behind the value it is reading.
 * Digits align from the right, so crossing a thousands boundary still
 * rolls place-by-place. Replaces the old numeric count tween: intermediate
 * values the rate table never priced are never painted.
 *
 * Accessibility: the rolling node stays out of the accessibility tree and
 * the settled value is announced once from sr-only text.
 */
export function Figure({
  value,
  size = "figure",
  tone = "ink",
  post,
  className = "",
  announce = true,
}: {
  value: string;
  size?: FigureSize;
  tone?: FigureTone;
  /** Unit text set on the same baseline, e.g. "/ month". */
  post?: string;
  className?: string;
  /** Skip the extra live region when a surrounding result region already announces. */
  announce?: boolean;
}) {
  const reduced = useAppReducedMotion();
  // Kept for the life of this figure so a change can be announced once to
  // assistive tech without reading the initial value as an update.
  const [initialValue] = useState(value);
  const changed = value !== initialValue;
  // Previous settled value, held for one animation window (max stagger
  // .14s + .12s roll, settled at ~.26s) so changed digits can roll against
  // it, then advanced. Rapid changes extend the window via the cleanup.
  const [prevValue, setPrevValue] = useState(value);
  // Scrub detection, adjusted during render (the React-endorsed pattern for
  // deriving state from a changed prop): while a slider scrubs, values
  // arrive faster than the settle timer above advances `prevValue`, so a
  // change that lands while `prevValue` is still behind the last seen value
  // marks a scrub. Scrubbing figures render statically — the number tracks
  // the thumb with no animation competing for the main thread — and the
  // roll resumes for the first change after the value settles. The state
  // resets in the same pass that observes the settle, so it never sticks.
  const [seenValue, setSeenValue] = useState(value);
  const [scrubbing, setScrubbing] = useState(false);
  if (seenValue !== value) {
    setSeenValue(value);
    if (prevValue !== seenValue) setScrubbing(true);
  } else if (scrubbing && prevValue === value) {
    setScrubbing(false);
  }
  useEffect(() => {
    if (prevValue === value) return;
    const id = setTimeout(() => setPrevValue(value), 300);
    return () => clearTimeout(id);
  }, [value, prevValue]);

  const digits = [...value].filter((ch) => /\d/.test(ch));
  const prevDigits = [...prevValue].filter((ch) => /\d/.test(ch));

  const numeric = (text: string) => Number(text.replace(/[^\d.]/g, ""));
  const dir = numeric(value) >= numeric(prevValue) ? 1 : -1;

  // Stagger only the digits that actually changed, left to right.
  const changedAt = new Map<number, number>();
  let changedCount = 0;
  digits.forEach((digit, i) => {
    const fromRight = digits.length - 1 - i;
    const before = prevDigits[prevDigits.length - 1 - fromRight];
    if (before !== undefined && before !== digit) {
      changedAt.set(i, changedCount);
      changedCount += 1;
    }
  });

  let digitIndex = -1;
  const rendered = [...value].map((ch, i) => {
    if (!/\d/.test(ch)) return <span key={`c${i}`}>{ch}</span>;
    digitIndex += 1;
    const slot = digitIndex;
    const fromRight = digits.length - 1 - slot;
    if (reduced || scrubbing || !changedAt.has(slot)) {
      return (
        <span key={`d${slot}-${ch}`} className="inline-block">
          {ch}
        </span>
      );
    }
    const delay = Math.min((changedAt.get(slot) ?? 0) * 0.035, 0.14);
    return (
      <span key={`slot${slot}`} className="relative inline-block overflow-hidden align-bottom">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={`${fromRight}-${ch}`}
            className="inline-block"
            initial={{ y: dir * 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: dir * -8, opacity: 0 }}
            transition={{ duration: duration.micro, ease: ease.bounce, delay }}
          >
            {ch}
          </motion.span>
        </AnimatePresence>
      </span>
    );
  });

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 whitespace-nowrap ${className}`}>
      <span aria-hidden className={`figure font-semibold ${SIZE[size]} ${TONE_CLASS[tone]}`}>
        {rendered}
      </span>
      <span className="sr-only">{value}</span>
      {announce && (
        <span
          role="status"
          aria-live="polite"
          data-figure-updated={changed ? "" : undefined}
          className="sr-only"
        >
          {changed ? `Updated to ${value}` : ""}
        </span>
      )}
      {post && <span className="font-sans text-footnote text-ink-subtle">{post}</span>}
    </span>
  );
}
