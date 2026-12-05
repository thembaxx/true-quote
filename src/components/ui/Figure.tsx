"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

export type FigureSize = "hero" | "figure" | "row";
export type FigureTone = "ink" | "accent" | "warn" | "verify";

const SIZE: Record<FigureSize, string> = {
  hero: "text-figure-hero",
  figure: "text-figure",
  row: "text-figure-row",
};

const TONE: Record<FigureTone, string> = {
  ink: "text-ink",
  accent: "text-accent",
  warn: "text-warn",
  verify: "text-verify",
};

const NUMBER = /^(\D*?)([\d,]+(?:\.\d+)?)(\D*)$/;

/** Splits a value such as "R2 613.36" into prefix, number, suffix so the number can tween. */
function parse(text: string) {
  const m = NUMBER.exec(text);
  if (!m) return null;
  const decimals = (m[2].split(".")[1] ?? "").length;
  return { pre: m[1], n: Number(m[2].replace(/[,\s]/g, "")), post: m[3], decimals };
}

function format(n: number, decimals: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * A rand figure: Goeist Mono, tabular, on one line. Tweens only when the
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
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = valueRef.current;
    if (!el) return;
    const from = parse(previous.current);
    const to = parse(value);
    previous.current = value;
    const sameShape = from && to && from.pre === to.pre && from.post === to.post;
    if (!sameShape || from.n === to.n || reduced) {
      el.textContent = value;
      return;
    }
    const controls = animate(from.n, to.n, {
      duration: 0.35,
      ease: "easeOut",
      onUpdate: (n) => {
        el.textContent = to.pre + format(n, to.decimals) + to.post;
      },
      onComplete: () => {
        el.textContent = value;
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 whitespace-nowrap ${className}`}>
      <span ref={valueRef} className={`figure font-medium ${SIZE[size]} ${TONE[tone]}`}>
        {value}
      </span>
      {post && (
        <span className="font-mono text-micro uppercase text-ink-subtle">{post}</span>
      )}
    </span>
  );
}