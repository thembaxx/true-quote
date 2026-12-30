"use client";

import { useId, useRef } from "react";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import {
  FIELDS,
  isPickerField,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { Segmented } from "@/components/ui/Segmented";
import { ProductPicker } from "./ProductPicker";
import { IntakeDate } from "./IntakeDate";
import { IntakeMic } from "./IntakeMic";
import { Select } from "@/components/ui/Select";
import { FIELD_INPUT } from "./field-styles";
import { press, spring } from "@/lib/motion";
import { FieldHint } from "@/components/ui/FieldHint";
import { spokenNumberToValue } from "@/lib/spoken-number";

import {
  cleanRandPaste,
  personalLoanLimitZar,
  readRand,
  termOptions,
  terms,
} from "@/lib/entry-values";
import { useState } from "react";
const STEPPER: Partial<Record<FieldId, { min: number; max: number; step: number; unit: string }>> =
  {
    children: { min: 0, max: 10, step: 1, unit: "children" },
    adults: { min: 1, max: 6, step: 1, unit: "adults" },
    creditableCoverYears: { min: 0, max: 60, step: 1, unit: "years" },
  };

/**
 * An untouched counter is unanswered, not zero or one. These are the explicit
 * first answers, so no default is ever priced as if the person chose it.
 */
const QUICK_COUNTS: Partial<Record<FieldId, readonly number[]>> = {
  adults: [1, 2, 3, 4],
  children: [0, 1, 2, 3],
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
  question,
}: {
  id: FieldId;
  value: IntakeValue;
  onChange: (value: IntakeValue) => void;
  /** The other answers, so list controls know how many dependants to show. */
  answers?: IntakeAnswers;
  describedBy?: string;
  invalid?: boolean;
  question?: string;
}) {
  const field = FIELDS[id];
  const baseId = useId();
  // Child-age inputs, so typing a two-digit age can move straight to the next child.
  const ageInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  // Link CodePuncher shake on becoming invalid (globals .field-error-shake).
  // Class-only: the node never remounts, so focus/caret survive; the error
  // text rendered by the caller always accompanies the shake. It fires once
  // on becoming invalid — never per keystroke while staying invalid, which
  // would translate the field under the caret mid-typing.
  const shake = invalid ? "field-error-shake" : "";
  const shakeRef = useRef<HTMLDivElement | null>(null);

  const [years, setYears] = useState(() => termOptions(question) === terms.home);
  const [raw, setRaw] = useState<string | null>(null);
  const moneyInputRef = useRef<HTMLInputElement>(null);
  const micRef = useRef<HTMLButtonElement>(null);
  const [micEcho, setMicEcho] = useState<{ transcript: string; shown: string | null } | null>(null);
  const spokenEcho = (transcript: string, shown: string | null) => {
    setMicEcho({ transcript: transcript.trim(), shown });
  };
  const retryMic = () => {
    setMicEcho(null);
    micRef.current?.click();
  };
  if (id === "loanTerm") {
    const { min, max, choices } = termOptions(question);
    const months = typeof value === "number" ? value : undefined;
    const exact = months === undefined || months % 12 === 0;
    const inYears = years && exact;
    return (
      <div className={"space-y-3 " + shake} ref={shakeRef}>
        <div
          className={choices.length === 5 ? "grid grid-cols-5 gap-1.5" : "flex flex-wrap gap-1.5"}
        >
          {choices.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={months === option}
              onClick={() => {
                if (option % 12) setYears(false);
                onChange(option);
              }}
              className="min-h-11 min-w-11 flex-1 rounded-control border border-line px-1 text-callout font-medium tabular-nums aria-pressed:border-verify aria-pressed:bg-verify-soft aria-pressed:text-verify"
            >
              {quickLabel(id, option)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={FIELD_INPUT + " min-w-20 flex-1 basis-20"}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-label={"Loan term in " + (inYears ? "years" : "months")}
            inputMode="numeric"
            value={months === undefined ? "" : months / (inYears ? 12 : 1)}
            onChange={(e) => {
              const v = e.target.value;
              if (/^\d{0,4}$/.test(v)) onChange(v ? Number(v) * (inYears ? 12 : 1) : undefined);
            }}
          />
          <div className="flex rounded-input bg-inset p-1">
            {["Months", "Years"].map((unit, i) => (
              <button
                key={unit}
                type="button"
                disabled={!!i && !exact}
                aria-pressed={!!i === inYears}
                onClick={() => setYears(!!i)}
                className="min-h-11 rounded-control px-2 text-callout aria-pressed:bg-shell aria-pressed:text-verify disabled:opacity-60"
              >
                {unit}
              </button>
            ))}
          </div>
        </div>
        <p className="text-footnote text-ink-muted">
          {inYears ? Math.ceil(min / 12) : min} to {inYears ? max / 12 : max}{" "}
          {inYears ? "years" : "months"}.
          {!exact
            ? " Use months for a partial year."
            : inYears && months
              ? " " + months + " months."
              : ""}
        </p>
      </div>
    );
  }
  if (field.control === "date") {
    const formatHint =
      "DD/MM/YYYY. Use arrow keys to move; Page Up moves a month. Type a date or choose it from the calendar.";
    return (
      <IntakeDate
        label={
          <>
            <span>{field.label}</span>
            <FieldHint label={`${field.label} help`} text={formatHint} />
          </>
        }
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
          className={`flex flex-wrap gap-1.5 ${shake}`}
        >
          {quick.map((option) => (
            <motion.button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              whileTap={press}
              transition={spring.snappy}
              className="inline-flex min-h-11 min-w-11 grow items-center justify-center rounded-control border border-line bg-surface px-1 text-footnote font-medium text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
              className="inline-flex min-h-11 min-w-11 grow items-center justify-center rounded-control border border-line bg-surface px-1 text-footnote font-medium text-ink-muted transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
      <div className="flex flex-col gap-2">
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
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-shell text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-line [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-shell text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-line [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Plus aria-hidden className="size-4" weight="bold" />
          </motion.button>
          <IntakeMic
            buttonRef={micRef}
            label={`Speak ${field.label.toLowerCase()}`}
            onHeard={(transcript) => {
              const parsed = spokenNumberToValue(transcript);
              if (parsed === null) {
                spokenEcho(transcript, null);
                return;
              }
              const next = Math.min(config.max, Math.max(config.min, Math.round(parsed)));
              onChange(next);
              spokenEcho(
                transcript,
                `${next} ${next === 1 ? (singularUnit[config.unit] ?? config.unit) : config.unit}`,
              );
            }}
          />
        </div>
        {micEcho && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 text-footnote text-ink-muted"
          >
            <span>
              {micEcho.shown
                ? `Heard "${micEcho.transcript}" → ${micEcho.shown}`
                : `Could not read a number from "${micEcho.transcript}". Type it instead.`}
            </span>
            <button
              type="button"
              className="min-h-11 rounded-control px-2 font-medium text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={retryMic}
            >
              Retry
            </button>
          </div>
        )}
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
      "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-shell text-ink transition-[color,border-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:border-line [@media(hover:hover)_and_(pointer:fine)]:disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
                  enterKeyHint={index === children - 1 ? "done" : "next"}
                  onKeyDown={(e) => {
                    if (
                      !e.nativeEvent.isComposing &&
                      e.key === "Enter" &&
                      index < children - 1 &&
                      shownAge !== undefined
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      ageInputRefs.current[index + 1]?.focus();
                    }
                  }}
                  placeholder="0–30"
                  value={shownAge === undefined ? "" : String(shownAge)}
                  onChange={(event) => {
                    const digits = event.target.value;
                    if (!/^\d*$/.test(digits)) return;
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

  if (isPickerField(id)) {
    return (
      <ProductPicker
        field={id}
        value={value}
        onChange={onChange}
        describedBy={describedBy}
        invalid={invalid}
      />
    );
  }

  if (field.control === "select") {
    return (
      <div ref={shakeRef} className={shake}>
        <Select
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

  const amount = typeof value === "number" && Number.isFinite(value) ? value : undefined;
  // A typed draft is only shown while it still matches the controlled amount;
  // an external value change falls back to the formatted prop during render.
  const activeRaw = raw !== null && amount !== undefined && readRand(raw) !== amount ? null : raw;
  const range =
    id === "loanAmount" &&
    (answers?.creditProduct ?? answers?.loanProduct) === "personal" &&
    field.range
      ? { ...field.range, max: personalLoanLimitZar }
      : field.range;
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
  const suffix =
    id === "monthlyIncome" || id === "chronicSpend" || id === "cardPayment"
      ? "/month"
      : id === "sumInsured" || id === "loanAmount" || id === "cardBalance" || id === "cardLimit"
        ? "total"
        : "";
  const parsedRaw = activeRaw === null ? null : readRand(activeRaw);
  const preview = parsedRaw !== null && !outOfRange ? parsedRaw : null;
  const quickAmounts =
    id === "sumInsured" || id === "loanAmount" || id === "cardLimit"
      ? [100_000, 250_000, 500_000, 1_000_000].filter(
          (value) => !range || (value >= range.min && value <= range.max),
        )
      : [];
  const shortAmount = (value: number) =>
    value >= 1_000_000 ? `R${value / 1_000_000}m` : `R${value / 1_000}k`;
  const stepAmount = (direction: 1 | -1) => {
    const base = parsedRaw ?? amount ?? range?.min ?? 0;
    const next = Math.min(
      range?.max ?? 100_000_000,
      Math.max(range?.min ?? 0, base + direction * 100),
    );
    setRaw(String(next));
    onChange(next);
  };

  return (
    <div ref={shakeRef} className={`flex flex-col gap-2 ${shake}`}>
      <div className="flex items-start gap-2">
        <div className="relative min-w-0 flex-1">
          <span
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-field text-ink-muted"
          >
            R
          </span>
          <input
            ref={moneyInputRef}
            type="text"
            inputMode="decimal"
            enterKeyHint="next"
            autoComplete="off"
            value={activeRaw ?? (amount === undefined ? "" : String(amount))}
            onFocus={(e) => e.currentTarget.select()}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text");
              if (!text) return;
              event.preventDefault();
              const cleaned = cleanRandPaste(text);
              setRaw(cleaned);
              onChange(readRand(cleaned) ?? (cleaned ? "invalid" : undefined));
            }}
            onChange={(event) => {
              setRaw(event.target.value);
              onChange(
                readRand(event.target.value) ?? (event.target.value ? "invalid" : undefined),
              );
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp") {
                event.preventDefault();
                stepAmount(1);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                stepAmount(-1);
              } else if (range && event.key === "Home") {
                event.preventDefault();
                setRaw(String(range.min));
                onChange(range.min);
              } else if (range && event.key === "End") {
                event.preventDefault();
                setRaw(String(range.max));
                onChange(range.max);
              }
            }}
            onBlur={() => {
              if (parsedRaw !== null) setRaw(formatZar(parsedRaw).replace(/^R\s*/, ""));
            }}
            placeholder={field.placeholder ?? "0"}
            aria-label={field.label}
            aria-invalid={
              invalid ||
              outOfRange ||
              (activeRaw !== null && activeRaw !== "" && parsedRaw === null) ||
              undefined
            }
            aria-describedby={moneyDescribedBy}
            className={`${FIELD_INPUT} pl-8 ${suffix ? "pr-20" : ""}`}
          />
          {suffix && (
            <span
              aria-hidden
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-callout text-ink-muted"
            >
              {suffix}
            </span>
          )}
        </div>
        <IntakeMic
          buttonRef={micRef}
          label={`Speak ${field.label.toLowerCase()}`}
          onHeard={(transcript) => {
            const parsed = spokenNumberToValue(transcript);
            if (parsed === null) {
              spokenEcho(transcript, null);
              return;
            }
            const next = range ? Math.min(range.max, Math.max(range.min, parsed)) : parsed;
            setRaw(String(next));
            onChange(next);
            spokenEcho(transcript, formatZar(next));
          }}
        />
      </div>
      {micEcho && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 text-footnote text-ink-muted"
        >
          <span>
            {micEcho.shown
              ? `Heard "${micEcho.transcript}" → ${micEcho.shown}`
              : `Could not read an amount from "${micEcho.transcript}". Type it instead.`}
          </span>
          {micEcho.shown && (
            <button
              type="button"
              className="min-h-11 rounded-control px-2 font-medium text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() => {
                moneyInputRef.current?.focus();
                moneyInputRef.current?.select();
              }}
            >
              Change
            </button>
          )}
          <button
            type="button"
            className="min-h-11 rounded-control px-2 font-medium text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={retryMic}
          >
            Retry
          </button>
        </div>
      )}
      {activeRaw && parsedRaw === null && (
        <p className="text-body text-warn">
          Enter a rand amount, for example 5200, R5 200, 350k or 1.2m.
        </p>
      )}
      {preview !== null && (
        <p className="flex min-h-11 items-center justify-between gap-2 text-callout tabular-nums text-ink-muted">
          <span aria-live="polite">{formatZar(preview)}</span>
          <button
            type="button"
            className="min-h-11 rounded-control px-2 text-caption font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => {
              setRaw(null);
              setMicEcho(null);
              onChange(undefined);
            }}
          >
            Clear
          </button>
        </p>
      )}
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
      {quickAmounts.length > 0 && (
        <div
          role="group"
          aria-label="Quick amounts"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-caption text-ink-subtle">Shortcuts</span>
          {quickAmounts.map((quick) => (
            <button
              key={quick}
              type="button"
              aria-pressed={amount === quick}
              onClick={() => {
                setRaw(null);
                onChange(quick);
              }}
              className="min-h-11 rounded-control border border-line px-3 text-callout font-medium tabular-nums text-ink transition-colors duration-micro ease-ui aria-pressed:border-verify aria-pressed:bg-verify-soft aria-pressed:text-verify focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {shortAmount(quick)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
