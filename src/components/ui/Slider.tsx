"use client";

import { useId } from "react";

/**
 * Native range input, styled as one crisp track with a tactile accent thumb
 * (the track CSS lives in globals.css under .range-control). Keyboard, touch
 * and assistive behaviour stay native; the value renders above in tabular sans.
 */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const id = useId();
  const hintId = useId();
  const text = format(value);
  const pct = Math.min(Math.max(((value - min) / Math.max(max - min, 1)) * 100, 0), 100);

  return (
    <div className="group/slider flex flex-col gap-1">
      <div className="flex flex-col gap-0.5">
        <label
          htmlFor={id}
          className="font-mono text-[10.5px] uppercase leading-tight tracking-[0.12em] text-ink-subtle transition-colors duration-short group-focus-within/slider:text-accent"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          className="figure text-[1.125rem] font-semibold leading-tight tracking-[-0.025em] text-ink"
        >
          {text}
        </output>
      </div>
      <div className="relative flex h-11 items-center">
        <span aria-hidden className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line/75">
          <span
            className="block h-full rounded-full bg-accent-fill transition-[width] duration-micro ease-ui"
            style={{ width: `${pct}%` }}
          />
        </span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-valuetext={text}
          aria-describedby={hint ? hintId : undefined}
          className="range-control relative z-10"
        />
      </div>
      {hint && (
        <p id={hintId} className="text-footnote text-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}