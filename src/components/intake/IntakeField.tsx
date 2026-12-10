"use client";

import { useId } from "react";
import { Minus, Plus } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { FIELDS, type FieldId, type IntakeAnswers, type IntakeValue } from "@/lib/intake";
import { Toggle } from "@/components/ui/Toggle";
import { IntakeDate } from "./IntakeDate";
import { IntakeSelect } from "./IntakeSelect";
import { FIELD_INPUT } from "./field-styles";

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
  if (id === "loanTerm")
    return value >= 60 && value % 12 === 0 ? `${value / 12} yr` : `${value} mo`;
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
  // Link CodePuncher shake on becoming invalid (globals .field-error-shake).
  // Class-only: the node never remounts, so focus/caret survive; the error
  // text rendered by the caller always accompanies the shake.
  const shake = invalid ? "field-error-shake" : "";

  if (field.control === "date") {
    return (
      <IntakeDate
        label={field.label}
        value={typeof value === "string" ? value : undefined}
        onChange={onChange}
        describedBy={describedBy}
        invalid={invalid}
        shake={shake}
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
          className={`flex flex-wrap gap-2 ${shake}`}
        >
          {quick.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onChange(option)}
              className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-footnote font-medium text-ink transition-[color,border-color,transform] duration-micro ease-ui active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {quickLabel(id, option)}
            </button>
          ))}
          {/* The stepper behind the quick row reaches higher (6 adults, 10
              children); say so, or a larger household reads the row as a cap. */}
          {config.max > (quick[quick.length - 1] ?? config.min) && (
            <button
              type="button"
              onClick={() =>
                onChange(
                  Math.min(
                    config.max,
                    (quick[quick.length - 1] ?? config.min) + (MORE_STEP[id] ?? config.step),
                  ),
                )
              }
              aria-label={`More ${config.unit || field.label.toLowerCase()}`}
              className="inline-flex min-h-11 items-center rounded-control border border-dashed border-line bg-surface px-4 text-footnote font-medium text-ink-muted transition-[color,border-color,transform] duration-micro ease-ui active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              More
            </button>
          )}
        </div>
      );
    }

    const number = value;
    const decrease = Math.max(config.min, number - config.step);
    const increase = Math.min(config.max, number + config.step);

    return (
      <div
        role="group"
        aria-label={field.label}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        className={`flex items-center gap-3 ${shake}`}
      >
        <button
          type="button"
          aria-label={`Decrease ${field.label}`}
          disabled={number <= config.min}
          onClick={() => onChange(decrease)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-[color,border-color,transform] duration-micro ease-ui active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent disabled:opacity-40 disabled:hover:border-edge disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Minus aria-hidden className="size-4" weight="bold" />
        </button>
        <output aria-live="polite" className="flex min-w-16 flex-col items-center text-center">
          <span className="figure text-title-3 font-semibold text-ink">{number}</span>
          <span className="text-caption text-ink-subtle">{config.unit}</span>
        </output>
        <button
          type="button"
          aria-label={`Increase ${field.label}`}
          disabled={number >= config.max}
          onClick={() => onChange(increase)}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-edge bg-surface text-ink transition-[color,border-color,transform] duration-micro ease-ui active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent disabled:opacity-40 disabled:hover:border-edge disabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Plus aria-hidden className="size-4" weight="bold" />
        </button>
      </div>
    );
  }

  if (field.control === "ages") {
    const children = typeof answers?.children === "number" ? answers.children : 0;
    const ages: Array<number | null | undefined> = Array.isArray(value) ? value : [];

    return (
      <div
        role="group"
        aria-label={field.label}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        className={`flex flex-col gap-2 ${shake}`}
      >
        {Array.from({ length: children }, (_, index) => {
          const inputId = `${baseId}-age-${index}`;
          const age = ages[index];
          return (
            <div key={inputId} className="flex flex-col gap-1">
              <label htmlFor={inputId} className="text-caption text-ink-muted">
                Child {index + 1} age
              </label>
              <input
                id={inputId}
                type="text"
                inputMode="numeric"
                maxLength={2}
                enterKeyHint="next"
                placeholder="0–30"
                value={typeof age === "number" && Number.isFinite(age) ? String(age) : ""}
                onChange={(event) => {
                  const digits = event.target.value.replace(/[^\d]/g, "");
                  const next: Array<number | null | undefined> = Array.from(
                    { length: children },
                    (_, position) => ages[position],
                  );
                  next[index] = digits === "" ? undefined : Number(digits);
                  onChange(next as number[]);
                }}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className={`${FIELD_INPUT} tabular-nums`}
              />
            </div>
          );
        })}
      </div>
    );
  }

  if (field.control === "select") {
    return (
      <div className={shake}>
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
    return (
      <div className={shake}>
        <Toggle
          checked={value === true}
          onChange={(checked) => onChange(checked)}
          label={field.label}
          trailing={value === true ? "Yes" : "No"}
        />
      </div>
    );
  }

  // Money. The number is stored as typed digits, so the field never fights the
  // caret with live thousands separators; the formatted figure sits below it.
  const quick = QUICK_AMOUNTS[id];
  const amount = typeof value === "number" ? value : undefined;
  const range = field.range;
  const showRange = amount === undefined && range !== undefined;
  const rangeId = `${baseId}-range`;
  const rangeText = range
    ? range.min > 0
      ? `${formatZar(range.min)} to ${formatZar(range.max)}`
      : `Up to ${formatZar(range.max)}`
    : "";
  const moneyDescribedBy =
    [describedBy, showRange ? rangeId : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`flex flex-col gap-2 ${shake}`}>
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
          aria-invalid={invalid || undefined}
          aria-describedby={moneyDescribedBy}
          className={`${FIELD_INPUT} pl-8`}
        />
      </div>
      {showRange && (
        <p id={rangeId} className="text-caption tabular-nums text-ink-subtle">
          {rangeText}
        </p>
      )}
      {amount !== undefined && amount > 0 && (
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
                "inline-flex min-h-11 items-center rounded-control border px-3.5 text-footnote font-medium transition-colors duration-short " +
                (amount === option
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-ink-muted hover:border-edge hover:text-ink")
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
