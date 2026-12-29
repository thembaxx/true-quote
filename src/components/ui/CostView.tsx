"use client";

import { Segmented } from "./Segmented";

const periods = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual" },
  { value: "withClaim", label: "1 claim" },
] as const;
export type CostPeriod = (typeof periods)[number]["value"];

export function CostView({
  value,
  onChange,
  claims,
}: {
  value: CostPeriod;
  onChange: (period: CostPeriod) => void;
  claims: boolean;
}) {
  return (
    <Segmented
      label="Cost view"
      value={value}
      onValueChange={onChange}
      className="cost-view w-full"
      options={claims ? periods : periods.slice(0, 2)}
    />
  );
}

export function CostFigure({
  period,
  monthly,
  annual,
  withClaim,
}: {
  period: CostPeriod;
  monthly: string;
  annual?: string;
  withClaim?: string;
}) {
  const amounts = { monthly, annual, withClaim };
  const active = amounts[period] ? period : "monthly";
  return (
    <div
      className="cost-figure grid grid-cols-1 min-w-0 tabular-nums"
      role="status"
      aria-atomic="true"
    >
      {periods.map(
        ({ value }) =>
          amounts[value] && (
            <div
              key={value}
              aria-hidden={active !== value}
              className="flex flex-wrap items-baseline gap-x-2"
            >
              <strong className="text-xl font-semibold">{amounts[value]}</strong>
              <span className="text-ink-muted">
                {value === "monthly"
                  ? "/ month"
                  : value === "annual"
                    ? "/ year"
                    : "/ year with one excess"}
              </span>
            </div>
          ),
      )}
    </div>
  );
}
