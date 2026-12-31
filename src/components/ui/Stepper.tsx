"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { press, spring } from "@/lib/motion";

/**
 * Discrete counts (adults, children, visits a year) as a stepper, not a
 * slider: one tap is one exact value, with no thumb dragging between counts.
 * The figure is also typeable, so reaching 24 GP visits is one entry rather
 * than twenty-four taps: the box is a draft while focused (the Slider's
 * numeric-entry pattern), holds below-minimum intermediates without clamping
 * over the caret, and reverts to the committed value on blur. The formatted
 * text stays for assistive tech in a live region the button presses update.
 */
function defaultFormat(v: number) {
  return String(v);
}

export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  inline = false,
  format = defaultFormat,
  displayFormatted = false,
  inputLabel,
  disabled = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  inline?: boolean;
  format?: (value: number) => string;
  displayFormatted?: boolean;
  inputLabel?: string;
  disabled?: boolean;
}) {
  const reduce = useAppReducedMotion();
  const text = format(value);
  const [draft, setDraft] = useState<string | null>(null);
  const hintId = useId();
  const invalid =
    draft !== null && (!/^\d+$/.test(draft) || Number(draft) < min || Number(draft) > max);
  const emitted = useRef(value);
  useEffect(() => {
    // Keep the intermediate digits emitted by a normal edit, but let a reset
    // or restored scenario replace them even while the input is focused.
    if (value !== emitted.current) setDraft(null);
    emitted.current = value;
  }, [value]);
  const buttonClass =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <div
      className={
        inline ? "flex min-w-0 flex-wrap items-center justify-between gap-1" : "flex flex-col gap-1"
      }
    >
      <span className="text-caption text-ink-subtle">{label}</span>
      <div
        data-stepper=""
        className={inline ? "flex w-36 max-w-full items-center gap-1" : "flex items-center gap-2"}
      >
        <motion.button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          className={buttonClass}
        >
          <Minus aria-hidden className="size-4" weight="bold" />
        </motion.button>
        <input
          type="text"
          inputMode="numeric"
          enterKeyHint="next"
          autoComplete="off"
          placeholder={String(min)}
          aria-label={inputLabel ?? label}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? hintId : undefined}
          value={draft ?? (displayFormatted ? text : String(value))}
          disabled={disabled}
          onFocus={(event) => {
            // Select the editable digits. Replacing a formatted value after
            // selection would move the caret to the end on the first edit.
            if (displayFormatted) event.currentTarget.value = String(value);
            setDraft(String(value));
            emitted.current = value;
            event.currentTarget.select();
          }}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            const digits = event.target.value.trim().replace(/^R\s*/i, "").replace(/\s/g, "");
            setDraft(digits);
            if (!/^\d+$/.test(digits)) return;
            const parsed = Number(digits);
            if (!Number.isFinite(parsed)) return;
            if (parsed > max) {
              emitted.current = max;
              onChange(max);
            } else if (parsed >= min) {
              emitted.current = parsed;
              onChange(parsed);
            }
          }}
          className="figure min-h-11 min-w-0 flex-1 rounded-input bg-transparent text-center text-figure-row font-semibold tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
        <motion.button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          className={buttonClass}
        >
          <Plus aria-hidden className="size-4" weight="bold" />
        </motion.button>
      </div>
      {invalid && (
        <p role="status" id={hintId} className="basis-full text-body text-catch">
          Enter a whole number from {format(min)} to {format(max)}. Using {text} for now.
        </p>
      )}
      <span role="status" className="sr-only">
        {text}
      </span>
    </div>
  );
}
