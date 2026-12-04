"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

type Tone = "emerald" | "amber" | "neutral";

const VALUE_TONE: Record<Tone, string> = {
  emerald: "text-accent",
  amber: "text-warn",
  neutral: "text-ink",
};

const NUMBER = /^(\D*?)([\d,]+(?:\.\d+)?)(\D*)$/;

/** Splits a value such as "R2 613.36" into prefix, number, suffix so the number can tween. */
function parse(text: string) {
  const m = NUMBER.exec(text);
  if (!m) return null;
  const digits = m[2].split(".")[1] ?? "";
  return { pre: m[1], n: Number(m[2].replace(/,/g, "")), post: m[3], decimals: digits.length };
}

function format(n: number, decimals: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "neutral",
  variant = "card",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  variant?: "card" | "row";
}) {
  const valueRef = useRef<HTMLParagraphElement>(null);
  const previous = useRef(value);
  const reduced = useReducedMotion();

  // Tween the figure when the value changes, e.g. while a result streams in.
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
      duration: 0.45,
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
    <div
      className={
        variant === "card"
          ? "flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-5 shadow-card"
          : "flex flex-col gap-1"
      }
    >
      <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-subtle">{label}</p>
      <p ref={valueRef} className={`text-figure font-semibold tabular-nums ${VALUE_TONE[tone]}`}>
        {value}
      </p>
      {hint && <p className="text-meta text-ink-subtle">{hint}</p>}
    </div>
  );
}
