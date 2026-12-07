"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { spring } from "@/lib/motion";

export type FigureSize = "hero" | "figure" | "row" | "control" | "caption";
export type FigureTone = "ink" | "accent" | "warn" | "verify";

const SIZE: Record<FigureSize, string> = {
  hero: "text-figure-hero",
  figure: "text-figure",
  row: "text-figure-row",
  control: "text-control",
  caption: "text-caption",
};

const TONE: Record<FigureTone, string> = {
  ink: "text-ink",
  accent: "text-accent",
  warn: "text-warn",
  verify: "text-verify",
};

// The number may already carry thousands separators, as ZAR does with a space.
const NUMBER = /^([^\d]*)(\d[\d,]*(?:[\s\u00A0\u202F]\d{3})*(?:\.\d+)?)([\s\S]*)$/;

/** Splits a value such as "R2 613.36" into prefix, number, suffix so the number can tween. */
function parse(text: string) {
  const m = NUMBER.exec(text);
  if (!m) return null;
  const decimals = (m[2].split(".")[1] ?? "").length;
  const separator = m[2].match(/[,\u00A0\u202F ]/)?.[0] ?? ",";
  return {
    pre: m[1],
    n: Number(m[2].replace(/[,\s\u00A0\u202F]/g, "")),
    post: m[3],
    decimals,
    separator,
  };
}

function format(n: number, decimals: number, separator: string): string {
  const text = n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return separator === "," ? text : text.replace(/,/g, separator);
}

/**
 * A rand figure: Geist, tabular, on one line. Tweens only when the
 * value's shape stays the same and the number actually changes, so a
 * streaming arrival slides instead of snapping, and a different currency
 * shape never cross-fades numbers.
 */
export function Figure({
  value,
  size = "figure",
  tone = "ink",
  post,
  className = "",
}: {
  value: string;
  size?: FigureSize;
  tone?: FigureTone;
  /** Unit text set on the same baseline, e.g. "/ month". */
  post?: string;
  className?: string;
}) {
  const valueRef = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  // The last painted number, so an interrupted tween continues from what is on
  // screen instead of jumping back to the previous target.
  const painted = useRef<number | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = valueRef.current;
    if (!el) return;
    const from = parse(previous.current);
    const to = parse(value);
    previous.current = value;
    if (!from || !to || from.pre !== to.pre || from.post !== to.post || reduced) {
      painted.current = null;
      el.textContent = value;
      return;
    }
    const start = painted.current ?? from.n;
    if (start === to.n) {
      painted.current = to.n;
      el.textContent = value;
      return;
    }
    const controls = animate(start, to.n, {
      ...spring.figure,
      onUpdate: (n) => {
        painted.current = n;
        el.textContent = to.pre + format(n, to.decimals, to.separator) + to.post;
      },
      onComplete: () => {
        painted.current = to.n;
        el.textContent = value;
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 whitespace-nowrap ${className}`}>
      {/* The tween writes every frame, so the visible node stays out of the
          accessibility tree and the final value is read once from sr-only. */}
      <span
        ref={valueRef}
        aria-hidden
        className={`figure font-semibold ${SIZE[size]} ${TONE[tone]}`}
      >
        {value}
      </span>
      <span className="sr-only">{value}</span>
      {post && <span className="font-sans text-footnote text-ink-muted">{post}</span>}
    </span>
  );
}
