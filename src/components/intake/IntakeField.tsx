"use client";

import { useEffect, useId, useRef } from "react";
import { Minus, Plus } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { FIELDS, type FieldId, type IntakeAnswers, type IntakeValue } from "@/lib/intake";
import { Segmented } from "@/components/ui/Segmented";
import { IntakeDate } from "./IntakeDate";
import { IntakeSelect } from "./IntakeSelect";
import { FIELD_INPUT } from "./field-styles";
import { duration, ease, press, spring } from "@/lib/motion";

/** Starting points for the one field where a guessed range helps. */
const QUICK_AMOUNTS: Partial<Record<FieldId, readonly number[]>> = {
  monthlyIncome: [10_000, 20_000, 35_000, 50_000],
};

const STEPPER: Partial<Record<FieldId, { min: number; max: number; step: number; unit: string }>> =
  {
    children: { min: 0, max: 10, step: 1, unit: "children" },
    adults: { min: 1, max: 6, step: 1, unit: "adults" },
    loanTerm: { min: 6, max: 360, step: 12, unit: "months" },
    creditableCoverYears: { min: 0, max: 60, step: 1, unit: "years" },
  };

/**
 * An untouched counter is unanswered, not zero or one. These are the explicit
 * first answers, so no default is ever priced as if the person chose it.
 */
const QUICK_COUNTS: Partial<Record<FieldId, readonly number[]>> = {
  adults: [1, 2, 3, 4],
  children: [0, 1, 2, 3],
  loanTerm: [12, 24, 36, 48, 60, 72, 120, 180, 240, 300, 360],
  creditableCoverYears: [0, 5, 10, 15, 20],
};

/** A "More" jump can cover several steps where one click per unit would be tedious. */
const MORE_STEP: Partial<Record<FieldId, number>> = {
  // Cover before 21 does not count, so 30 is about the realistic ceiling.
  creditableCoverYears: 10,
};

const quickLabel = (id: FieldId, value: number): string => {
  if (id === "children" && value === 0) return "None";
  if (id === "adults" && value === 1) return "Just me";
  if (id === "creditableCoverYears")
    return value === 0 ? "None" : value === 1 ? "1 yr" : `${value} yrs`;
  // Loan terms are labelled in years whenever they are whole years, months
  // otherwise: one unit per chip row, never "12 mo" next to "5 yr".
  if (id === "loanTerm") return value % 12 === 0 ? `${value / 12} yr` : `${value} mo`;
  return String(value);
};

/** One control for one intake field. The question and helper live above it. */
export function IntakeField({
  id,
  value,
  onChange,
  answers,
  describedBy,
  invalid = false,
}: {
  id: FieldId;
  value: IntakeValue;
  onChange: (value: IntakeValue) => void;
  /** The other answers, so list controls know how many dependants to show. */
  answers?: IntakeAnswers;
  describedBy?: string;
  invalid?: boolean;
}) {
  const field = FIELDS[id];
  const baseId = useId();
  // Child-age inputs, so typing a two-digit age can move straight to the next child.
  const ageInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  // Link CodePuncher shake on becoming invalid (globals .field-error-shake).
  // Class-only: the node never remounts, so focus/caret survive; the error
  // text rendered by the caller always accompanies the shake.
  const shake = invalid ? "field-error-shake" : "";
  const reduceMotion = useReducedMotion();
  const shakeRef = useRef<HTMLDivElement | null>(null);
  const prevInvalidRef = useRef(invalid);
  const prevValueRef = useRef(value);
  // Changing the value while staying invalid replays the same keyframes via
  // WAAPI on the shake-bearing root (the CSS class alone cannot restart its
  // animation while it stays applied). Becoming invalid is left to the class.
  useEffect(() => {
    const changedWhileInvalid =
      invalid && prevInvalidRef.current && !Object.is(prevValueRef.current, value);
    prevInvalidRef.current = invalid;
    prevValueRef.current = value;
    if (!changedWhileInvalid || reduceMotion) return;
    const el = shakeRef.current;
    if (!el) return;
    // Retarget from the current position: cancel any in-flight shake, then
    // prepend the computed offset so rapid typing never snaps back to zero.
    el.getAnimations().forEach((a) => a.cancel());
    const matrix = getComputedStyle(el).transform;
    const currentX = matrix.startsWith("matrix(")
      ? Number(matrix.slice(7, -1).split(",")[4]) || 0
      : 0;
    el.animate(
      [
        { transform: `translateX(${currentX}px)` },
        { transform: "translateX(8px)", offset: 0.2 },
        { transform: "translateX(-6px)", offset: 0.45 },
        { transform: "translateX(4px)", offset: 0.7 },
        { transform: "translateX(0)" },
      ],
      { duration: duration.short * 1000, easing: `cubic-bezier(${ease.out.join(", ")})` },
    );
  }, [invalid, value, reduceMotion]);

  if (field.control === "date") {
    return (
      <IntakeDate
        label={field.label}
        value={typeof value === "string" ? value : undefined}
        onChange={onChange}
        describedBy={describedBy}
        invalid={invalid}
        shake={shake}
        shakeRef={shakeRef}
      />
    );
  }

  if (field.control === "stepper") {
    const config = STEPPER[id] ?? { min: 0, max: 10, step: 1, unit: "" };

    if (typeof value !== "number") {
      const quick = QUICK_COUNTS[id] ?? [
        config.min,
        config.min + config.step,
        config.min + config.step * 2,
      ];
      return (
        <div
          role="group"
          aria-label={field.label}
          aria-describedby={describedBy}
          data-invalid={invalid || undefined}
          ref={shakeRef}
          className={`flex flex-wrap gap-2 ${shake}`}
        >
          {quick.map((option) => (
            <motion.button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              whileTap={press}
              transition={spring.snappy}
              className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-footnote font-medium text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {quickLabel(id, option)}
            </motion.button>
          ))}
          {/* The stepper behind the quick row reaches higher (6 adults, 10
              children); say so, or a larger household reads the row as a cap. */}
          {config.max > (quick[quick.length - 1] ?? config.min) && (
            <motion.button
              type="button"
              onClick={() =>
                onChange(
                  Math.min(
                    config.max,
                    (quick[quick.length - 1] ?? config.min) + (MORE_STEP[id] ?? config.step),
                  ),
                )
              }
              whileTap={press}
              transition={spring.snappy}
              aria-label={`More ${config.unit || field.label.toLowerCase()}`}
              className="inline-flex min-h-11 items-center rounded-control border border-dashed border-line bg-surface px-4 text-footnote font-medium text-ink-muted transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              More
            </motion.button>
          )}
        </div>
      );
    }

    const number = value;
    const decrease = Math.max(config.min, number - config.step);
    const increase = Math.min(config.max, number + config.step);
    // "1 adults" reads wrong in the caption and to a screen reader; the unit
    // words are a closed set here, so singularise by name, not by stripping s.
    const singularUnit: Record<string, string> = {
      children: "child",
      adults: "adult",
      months: "month",
      years: "year",
    };
    const unitLabel = number === 1 ? (singularUnit[config.unit] ?? config.unit) : config.unit;

    // The chosen value stays editable: a stepper alone can only land on step
    // multiples (an 18-month term was unreachable), so the figure is a numeric
    // input between the minus and plus buttons. Clearing it returns to the
    // quick choices above instead of leaving a blank stepper.
    return (
      <div
        role="group"
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        ref={shakeRef}
        className={`flex items-center gap-3 ${shake}`}
      >
        <motion.button
          type="button"
          aria-label={`Decrease ${field.label}`}
          disabled={number <= config.min}
          onClick={() => onChange(decrease)}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Minus aria-hidden className="size-4" weight="bold" />
        </motion.button>
        <div className="flex w-20 flex-col items-center text-center">
          <input
            type="text"
            inputMode="numeric"
            enterKeyHint="next"
            autoComplete="off"
            value={String(number)}
            maxLength={String(config.max).length}
            onChange={(event) => {
              const digits = event.target.value
                .replace(/[^\d]/g, "")
                .slice(0, String(config.max).length);
              onChange(digits === "" ? undefined : Number(digits));
            }}
            onFocus={(event) => event.currentTarget.select()}
            aria-label={
              config.unit && config.unit !== field.label.toLowerCase()
                ? `${field.label} in ${config.unit}`
                : field.label
            }
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className="figure min-h-11 w-full rounded-input bg-transparent text-center text-title-3 font-semibold tabular-nums text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
          <span className="text-caption text-ink-subtle">{unitLabel}</span>
          {/* The button press changes the input under it; this mirrors the old
              live output so a screen reader still hears the new value. */}
          <span role="status" className="sr-only">
            {number} {unitLabel}
          </span>
        </div>
        <motion.button
          type="button"
          aria-label={`Increase ${field.label}`}
          disabled={number >= config.max}
          onClick={() => onChange(increase)}
          whileTap={press}
          transition={spring.snappy}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Plus aria-hidden className="size-4" weight="bold" />
        </motion.button>
      </div>
    );
  }

  if (field.control === "ages") {
    const children = typeof answers?.children === "number" ? answers.children : 0;
    const ages: Array<number | null | undefined> = Array.isArray(value) ? value : [];
    const agesRangeId = `${baseId}-ages-range`;
    // Ages are capped at two digits by the input, so 31+ is reachable by typing
    // but never silently: say the limit here, not only after Continue.
    const anyTooOld = ages.slice(0, children).some((age) => typeof age === "number" && age > 30);
    const agesDescribedBy =
      [describedBy, anyTooOld ? agesRangeId : undefined].filter(Boolean).join(" ") || undefined;

    // Validity is per child: an out-of-range age marks only its own input,
    // even before the step is attempted (the group warning under the inputs
    // carries the range message). A missing age counts only once the step
    // was attempted and rejected, matching validateStep's per-index errors.
    const ageInvalid = (index: number): boolean => {
      const age = ages[index];
      if (typeof age === "number") return age < 0 || age > 30;
      return invalid && (age === undefined || age === null);
    };

    const setAge = (index: number, nextAge: number | undefined) => {
      const next: Array<number | null | undefined> = Array.from(
        { length: children },
        (_, position) => ages[position],
      );
      next[index] = nextAge;
      onChange(next as number[]);
    };

    const stepButton =
      "inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

    return (
      <div
        role="group"
        aria-label={field.label}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        ref={shakeRef}
        className={`flex flex-col gap-2 ${shake}`}
      >
        {Array.from({ length: children }, (_, index) => {
          const inputId = `${baseId}-age-${index}`;
          const age = ages[index];
          const shownAge = typeof age === "number" && Number.isFinite(age) ? age : undefined;
          return (
            <div key={inputId} className="flex flex-col gap-1">
              <label htmlFor={inputId} className="text-caption text-ink-muted">
                Child {index + 1} age
              </label>
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  aria-label={`Decrease child ${index + 1} age`}
                  disabled={shownAge === undefined || shownAge <= 0}
                  onClick={() => setAge(index, Math.max(0, (shownAge ?? 1) - 1))}
                  whileTap={press}
                  transition={spring.snappy}
                  className={stepButton}
                >
                  <Minus aria-hidden className="size-4" weight="bold" />
                </motion.button>
                <input
                  ref={(element) => {
                    ageInputRefs.current[index] = element;
                  }}
                  id={inputId}
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  enterKeyHint="next"
                  placeholder="0–30"
                  value={shownAge === undefined ? "" : String(shownAge)}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/[^\d]/g, "");
                    setAge(index, digits === "" ? undefined : Number(digits));
                    // A two-digit age is complete: move on without another tap.
                    if (digits.length === 2) ageInputRefs.current[index + 1]?.focus();
                  }}
                  aria-invalid={ageInvalid(index) || undefined}
                  aria-describedby={agesDescribedBy}
                  className={`${FIELD_INPUT} tabular-nums`}
                />
                <motion.button
                  type="button"
                  aria-label={`Increase child ${index + 1} age`}
                  disabled={shownAge !== undefined && shownAge >= 99}
                  onClick={() => setAge(index, Math.min(99, (shownAge ?? 0) + 1))}
                  whileTap={press}
                  transition={spring.snappy}
                  className={stepButton}
                >
                  <Plus aria-hidden className="size-4" weight="bold" />
                </motion.button>
              </div>
            </div>
          );
        })}
        {anyTooOld && (
          <p id={agesRangeId} className="text-footnote text-warn">
            Child ages run 0 to 30 years.
          </p>
        )}
      </div>
    );
  }

  if (field.control === "select") {
    return (
      <div ref={shakeRef} className={shake}>
        <IntakeSelect
          label={field.label}
          options={field.options ?? []}
          value={typeof value === "string" ? value : undefined}
          onChange={onChange}
          placeholder={field.placeholder ?? `Choose ${field.label.toLowerCase()}`}
          describedBy={describedBy}
          invalid={invalid}
        />
      </div>
    );
  }

  if (field.control === "toggle") {
    // A yes/no question is a radio choice, not a setting: two labelled targets,
    // and neither is selected until the person taps one. A switch here showed
    // "No" for an answer nobody had given.
    return (
      <div ref={shakeRef} className={shake}>
        <Segmented
          label={field.label}
          value={value === true ? "yes" : value === false ? "no" : ""}
          onValueChange={(next) => onChange(next === "yes")}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
      </div>
    );
  }

  // Money. The number is stored as typed digits, so the field never fights the
  // caret with live thousands separators; the formatted figure and the priced
  // range sit below it. The placeholder is the example ("R" is already in the
  // field); the limit stays on screen after typing starts, and turns into a
  // warning the moment the figure leaves the range the validator enforces -
  // the same early warning the date field gives for an unpriceable age.
  const quick = QUICK_AMOUNTS[id];
  const amount = typeof value === "number" ? value : undefined;
  const range = field.range;
  const rangeId = `${baseId}-range`;
  const rangeText = range
    ? range.min > 0
      ? `${formatZar(range.min)} to ${formatZar(range.max)}`
      : `Up to ${formatZar(range.max)}`
    : "";
  const outOfRange =
    amount !== undefined && range !== undefined && (amount < range.min || amount > range.max);
  const rangeWarnText =
    !range || amount === undefined
      ? ""
      : amount > range.max
        ? `Up to ${formatZar(range.max)}`
        : amount < range.min
          ? `At least ${formatZar(range.min)}`
          : "";
  const moneyDescribedBy =
    [describedBy, range ? rangeId : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <div ref={shakeRef} className={`flex flex-col gap-2 ${shake}`}>
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-field text-ink-muted"
        >
          R
        </span>
        <input
          type="text"
          inputMode="numeric"
          enterKeyHint="next"
          autoComplete="off"
          value={amount === undefined ? "" : String(amount)}
          onChange={(event) => {
            const digits = event.target.value.replace(/[^\d]/g, "");
            onChange(digits ? Number(digits) : undefined);
          }}
          placeholder={field.placeholder ?? "0"}
          aria-label={field.label}
          aria-invalid={invalid || outOfRange || undefined}
          aria-describedby={moneyDescribedBy}
          className={`${FIELD_INPUT} pl-8`}
        />
      </div>
      {range && (
        <p
          id={rangeId}
          className={
            "tabular-nums " +
            (outOfRange ? "text-footnote font-medium text-warn" : "text-caption text-ink-subtle")
          }
        >
          {outOfRange ? rangeWarnText : rangeText}
        </p>
      )}
      {amount !== undefined && amount > 0 && !outOfRange && (
        <p className="text-footnote tabular-nums text-ink-subtle">{formatZar(amount)}</p>
      )}
      {quick && (
        <div className="flex flex-wrap gap-2">
          {quick.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              aria-pressed={amount === option}
              className={
                "inline-flex min-h-11 items-center rounded-control border px-3.5 text-footnote font-medium transition-[background-color,border-color,color,transform] duration-micro ease-ui active:scale-[0.97] " +
                (amount === option
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink")
              }
            >
              {formatZar(option)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
