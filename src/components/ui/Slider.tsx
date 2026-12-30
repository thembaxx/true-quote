"use client";

import { readRand } from "@/lib/entry-values";
import { useId, useState } from "react";
import { EdgeAwareTooltip } from "./EdgeAwareTooltip";

/**
 * Native range input, styled as one crisp track with a tactile accent thumb
 * (the track CSS lives in globals.css under .range-control). Keyboard, touch
 * and assistive behaviour stay native; the value renders above in tabular sans.
 */
function defaultFormat(v: number) {
  return String(v);
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = defaultFormat,
  hint,
  numeric = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
  /** Show an exact numeric entry beside the slider, for values a thumb cannot
   * land on. Bare `true` keeps the money default (an `R` prefix); pass an
   * object for other units: `{ suffix: "months" }` for a term, `{ suffix: "yrs" }`
   * for an age. The typed unit is always the slider's raw unit. */
  numeric?: boolean | { prefix?: string; suffix?: string };
}) {
  const id = useId();
  const hintId = useId();
  const rangeId = useId();
  const numericConfig = numeric === true ? { prefix: "R" } : numeric || null;
  // The numeric box is a draft while focused: it can be empty or mid-typing below the
  // minimum without the controlled value snapping back or clamping the first keystroke
  // over the caret. Blur reverts the box to the committed value.
  const [draft, setDraft] = useState<string | null>(null);
  const text = format(value);
  const fraction = Math.min(Math.max((value - min) / Math.max(max - min, 1), 0), 1);
  const pct = fraction * 100;
  const widestText = [format(min), format(max)].reduce((a, b) => (b.length > a.length ? b : a));

  return (
    <div className="group/slider flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <label
          htmlFor={id}
          className="text-body font-medium text-ink transition-colors duration-short ease-ui group-focus-within/slider:text-ink"
        >
          {label}
        </label>
        {numericConfig ? (
          <span className="flex items-center gap-2">
            {/* Numeric sliders keep the exact entry; the edge-aware value label
                is for the read-only output, where it replaces the header text. */}
            {numericConfig.prefix && (draft !== null || numericConfig.prefix !== "R") && (
              <span aria-hidden className="text-field text-ink-muted">
                {numericConfig.prefix}
              </span>
            )}
            <input
              type="text"
              inputMode={numericConfig.prefix === "R" ? "decimal" : "numeric"}
              enterKeyHint="next"
              title={`Arrow keys step by ${format(step)}. Home and End jump to the range ends.`}
              placeholder={String(min)}
              aria-label={
                numericConfig.suffix
                  ? `${label} in ${numericConfig.suffix}`
                  : numericConfig.prefix
                    ? `${label} amount`
                    : label
              }
              aria-describedby={[hint ? hintId : undefined, rangeId].filter(Boolean).join(" ")}
              value={
                draft ??
                (numericConfig.prefix === "R" ? format(value) : String(value))
              }
              onFocus={(event) => {
                setDraft(String(value));
                event.currentTarget.select();
              }}
              onBlur={() => setDraft(null)}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                  event.preventDefault();
                  const direction = event.key === "ArrowUp" ? 1 : -1;
                  const next = Math.min(max, Math.max(min, value + direction * step));
                  setDraft(String(next));
                  onChange(next);
                } else if (event.key === "Home" || event.key === "End") {
                  event.preventDefault();
                  const next = event.key === "Home" ? min : max;
                  setDraft(String(next));
                  onChange(next);
                }
              }}
              onChange={(event) => {
                const raw = event.target.value;
                setDraft(raw);
                const parsed =
                  numericConfig.prefix === "R"
                    ? readRand(raw)
                    : /^\d+$/.test(raw)
                      ? Number(raw)
                      : null;
                if (parsed === null || !Number.isFinite(parsed)) return;
                // Below the minimum the person may still be typing toward an in-range
                // figure ("2" on the way to 20000): hold. Above the maximum there is
                // nothing further to type toward, so clamp-commit as before.
                if (parsed > max) onChange(max);
                else if (parsed >= min) onChange(parsed);
              }}
              className={`figure min-h-11 min-w-0 rounded-input border border-line bg-inset px-2.5 py-1 text-right text-field font-semibold text-ink outline-none focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${numericConfig.prefix ? "w-28" : "w-16"}`}
            />
            {numericConfig.suffix && (
              <span aria-hidden className="text-field text-ink-muted">
                {numericConfig.suffix}
              </span>
            )}
          </span>
        ) : null}
      </div>
      <div className={numericConfig ? "relative" : "relative pt-8"}>
        {!numericConfig && (
          <EdgeAwareTooltip valueText={text} widestText={widestText} x={fraction} />
        )}
        <div className="relative flex h-11 items-center">
          <span
            aria-hidden
            className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line"
          >
            <span
              className="block h-full w-full rounded-full bg-ink"
              style={{ transform: `translateX(-${100 - pct}%)` }}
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
      </div>
      <div
        id={rangeId}
        className="flex items-baseline justify-between gap-2 text-caption tabular-nums text-ink-subtle"
      >
        <span className="shrink-0 whitespace-nowrap">{format(min)}</span>
        <span className="shrink-0 whitespace-nowrap">{format(max)}</span>
      </div>
      {hint && (
        <p id={hintId} className="text-footnote text-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}
