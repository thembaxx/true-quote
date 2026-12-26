"use client";

import { useState } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { MicroTool } from "@/components/MicroTool";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { QuoteChecklist } from "@/components/QuoteChecklist";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { Ring } from "@/components/ui/Ring";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { Stepper } from "@/components/ui/Stepper";
import { Units } from "@/components/ui/Units";
import {
  useResetTurnKeys,
  useTurnValue,
  type TurnPrimitive,
} from "@/components/turn-state-context";
import { formatZar } from "@/lib/engine/money";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  runBondRateShock,
  runExcessTradeoff,
  runLoanExplorer,
  runMedicalBreakeven,
  runMicroTool,
} from "@/lib/micro-tool";
import { cardEntranceAnimate, cardEntranceInitial, cardEntranceTransition } from "@/lib/motion";
import {
  resolveReplyBlock,
  type ReplyBlockPart,
  type ReplyBlockSpec,
  type ReplyLeafBlockSpec,
} from "@/lib/reply-blocks";

function InlineControlBlock({ spec }: { spec: Extract<ReplyLeafBlockSpec, { kind: "control" }> }) {
  const controlType = spec.controlType ?? "stepper";
  const [value, setValue] = useTurnValue<TurnPrimitive>(spec.key, spec.initial);

  if (controlType === "switch") {
    const checked = typeof value === "boolean" ? value : Boolean(spec.initial);
    return (
      <section
        data-reply-block="control"
        aria-label={spec.label}
        className="rounded-card border border-line/75 bg-shell p-4"
      >
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-body text-ink">
          <span className="font-medium">{spec.label}</span>
          <input
            type="checkbox"
            role="switch"
            aria-checked={checked}
            checked={checked}
            onChange={(event) => setValue(event.target.checked)}
            className="size-5 shrink-0 cursor-pointer accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
        </label>
      </section>
    );
  }

  if (controlType === "tabs" && spec.options && spec.options.length >= 2) {
    const selected = String(value);
    const stringOptions = spec.options.map((opt) => ({
      value: String(opt.value),
      label: opt.label,
    }));
    return (
      <section
        data-reply-block="control"
        aria-label={spec.label}
        className="rounded-card border border-line/75 bg-shell p-4"
      >
        <p className="mb-2 text-callout font-medium text-ink">{spec.label}</p>
        <Segmented
          label={spec.label}
          value={selected}
          options={stringOptions}
          onValueChange={(nextStr) => {
            const match = spec.options?.find((opt) => String(opt.value) === nextStr);
            if (match) setValue(match.value);
          }}
        />
      </section>
    );
  }

  if (controlType === "select" && spec.options && spec.options.length >= 2) {
    const selected = String(value);
    const stringOptions = spec.options.map((opt) => ({
      value: String(opt.value),
      label: opt.label,
    }));
    return (
      <section
        data-reply-block="control"
        aria-label={spec.label}
        className="rounded-card border border-line/75 bg-shell p-4"
      >
        <Select
          label={spec.label}
          value={selected}
          options={stringOptions}
          onChange={(nextStr) => {
            const match = spec.options?.find((opt) => String(opt.value) === nextStr);
            if (match) setValue(match.value);
          }}
        />
      </section>
    );
  }

  const min = spec.min ?? 0;
  const max = spec.max ?? 100;
  const numericValue = typeof value === "number" ? value : Number(spec.initial) || min;
  const clamped = Math.min(max, Math.max(min, numericValue));
  const unit = spec.unit?.trim();
  const format = unit ? (n: number) => (unit === "R" ? formatZar(n) : `${n} ${unit}`) : undefined;

  return (
    <section
      data-reply-block="control"
      aria-label={spec.label}
      className="rounded-card border border-line/75 bg-shell p-4"
    >
      <Stepper
        inline
        label={spec.label}
        value={clamped}
        min={min}
        max={max}
        step={spec.step ?? 1}
        format={format}
        displayFormatted={Boolean(unit)}
        onChange={(next) => setValue(next)}
      />
      {spec.choices && spec.choices.length > 0 && (
        <div className="mt-2.5">
          <ChipGroup
            label={`${spec.label} quick choices`}
            value={clamped}
            options={spec.choices
              .filter((choice) => choice >= min && choice <= max)
              .map((choice) => ({
                value: choice,
                label: unit === "R" ? formatZar(choice) : `${choice}`,
                ariaLabel: unit ? `${choice} ${unit}` : `${choice}`,
              }))}
            onChange={(next) => setValue(next)}
          />
        </div>
      )}
    </section>
  );
}

function InlineGpReadoutBlock({
  spec,
}: {
  spec: Extract<ReplyLeafBlockSpec, { kind: "gp-readout" }>;
}) {
  const [visits] = useTurnValue<number>(spec.key ?? "gpVisits", 4);
  const safeVisits = Math.max(0, Math.min(24, Math.round(visits)));
  const planA = MEDICAL_PLANS.find((p) => p.id === spec.planA);
  const planB = MEDICAL_PLANS.find((p) => p.id === spec.planB);
  const result = runMicroTool("gp-compare", {
    planA: spec.planA,
    planB: spec.planB,
    visits: safeVisits,
  });

  if (!result || !planA || !planB) return null;

  const rows = [
    { plan: planA, amount: result.first },
    { plan: planB, amount: result.second },
  ];

  return (
    <section
      data-reply-block="gp-readout"
      aria-label={spec.label ?? "Live GP cost readout"}
      className="rounded-card border border-line/75 bg-inset/50 p-4 text-body"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-semibold text-ink">{spec.label ?? "Live GP cost readout"}</span>
        <span className="text-caption tabular-nums text-ink-muted">
          {safeVisits} {safeVisits === 1 ? "visit" : "visits"} / year
        </span>
      </div>
      <dl className="mt-2 grid gap-2.5 border-t border-line/60 pt-2.5 tabular-nums">
        {rows.map(({ plan, amount }) => (
          <div key={plan.id} className="grid gap-0.5">
            <dt className="text-callout font-medium text-ink">
              {plan.scheme} {plan.plan}
            </dt>
            <dd className="flex flex-col gap-0.5">
              <span className="text-callout text-catch">{plan.finePrintCatch}</span>
              <span className="text-callout font-semibold text-ink">{formatZar(amount)}</span>
            </dd>
          </div>
        ))}
      </dl>
      {result.switchAt !== null && (
        <p className="mt-2 text-callout text-ink-muted">
          Plans switch at {result.switchAt} {result.switchAt === 1 ? "visit" : "visits"}.
        </p>
      )}
    </section>
  );
}

function InlineLoanExplorerBlock({
  spec,
}: {
  spec: Extract<ReplyLeafBlockSpec, { kind: "loan-explorer" }>;
}) {
  const [principal] = useTurnValue<number>(spec.principalKey ?? "loanPrincipal", spec.principalZar);
  const [term] = useTurnValue<number>(spec.termKey ?? "termMonths", spec.termMonths);
  const [budget] = useTurnValue<number>(spec.budgetKey ?? "monthlyBudget", spec.budgetZar ?? 0);
  const result = runLoanExplorer({
    offerId: spec.offerId,
    principalZar: principal,
    termMonths: term,
    ...(budget > 0 ? { monthlyBudgetZar: budget } : {}),
  });
  if (!result) return null;

  return (
    <section
      data-reply-block="loan-explorer"
      aria-label={`${result.lender} ${result.product} explorer`}
      className="rounded-card border border-line/75 bg-shell p-4 text-body"
    >
      <p className="text-callout font-semibold text-ink">
        {result.lender} {result.product}
      </p>
      <p className="mt-1 text-callout text-catch">{result.finePrintCatch}</p>
      <dl className="mt-4 grid gap-2 tabular-nums [&>div]:flex [&>div]:flex-wrap [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-x-3">
        <div>
          <dt className="text-caption text-ink-subtle">Monthly total</dt>
          <dd className="text-title-3 font-semibold text-ink">
            {formatZar(result.monthlyTotalZar)}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-subtle">Total cost of credit</dt>
          <dd className="text-callout font-semibold text-ink">{formatZar(result.totalCostZar)}</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-subtle">Initiation fee</dt>
          <dd className="text-callout text-ink">{formatZar(result.initiationFeeZar)}</dd>
        </div>
        <div>
          <dt className="text-caption text-ink-subtle">Annual rate</dt>
          <dd className="text-callout text-ink">{result.annualRatePct}%</dd>
        </div>
      </dl>
      {result.budgetGapZar !== undefined && (
        <p className={`mt-2.5 text-callout ${result.withinBudget ? "text-verify" : "text-catch"}`}>
          {result.withinBudget
            ? `${formatZar(result.budgetGapZar)} under your monthly budget.`
            : `${formatZar(Math.abs(result.budgetGapZar))} over your monthly budget.`}
        </p>
      )}
    </section>
  );
}

function InlineBondRateShockBlock({
  spec,
}: {
  spec: Extract<ReplyLeafBlockSpec, { kind: "bond-rate-shock" }>;
}) {
  const [principal] = useTurnValue<number>(spec.principalKey ?? "bondPrincipal", spec.principalZar);
  const [term] = useTurnValue<number>(spec.termKey ?? "bondTermMonths", spec.termMonths);
  const [delta] = useTurnValue<number>(spec.rateDeltaKey ?? "rateDeltaPct", spec.rateDeltaPct ?? 2);
  const result = runBondRateShock({
    offerId: spec.offerId,
    principalZar: principal,
    termMonths: term,
    rateDeltaPct: delta,
  });
  if (!result) return null;

  return (
    <section
      data-reply-block="bond-rate-shock"
      aria-label={`${result.lender} ${result.product} rate check`}
      className="rounded-card border border-line/75 bg-shell p-4 text-body"
    >
      <p className="text-callout font-semibold text-ink">
        {result.lender} {result.product}
      </p>
      <p className="mt-1 text-callout text-catch">{result.finePrintCatch}</p>
      <dl className="mt-4 grid gap-2 tabular-nums [&>div]:flex [&>div]:flex-wrap [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-x-3">
        <div>
          <dt className="text-caption text-ink-subtle">At {result.annualRatePct}%</dt>
          <dd className="text-title-3 font-semibold text-ink">
            {formatZar(result.monthlyTotalZar)}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-ink-subtle">
            At {result.shockedRatePct}% ({result.rateDeltaPct >= 0 ? "+" : ""}
            {result.rateDeltaPct}%)
          </dt>
          <dd className="text-title-3 font-semibold text-ink">
            {formatZar(result.shockedMonthlyTotalZar)}
          </dd>
        </div>
      </dl>
      <p className="mt-2.5 text-callout text-ink-muted tabular-nums">
        Monthly difference: {result.monthlyDeltaZar >= 0 ? "+" : ""}
        {formatZar(result.monthlyDeltaZar)}. Total cost change:{" "}
        {result.totalCostDeltaZar >= 0 ? "+" : ""}
        {formatZar(result.totalCostDeltaZar)}.
      </p>
    </section>
  );
}

function InlineExcessTradeoffBlock({
  spec,
}: {
  spec: Extract<ReplyLeafBlockSpec, { kind: "excess-tradeoff" }>;
}) {
  const [sumInsured] = useTurnValue<number>(spec.sumInsuredKey ?? "sumInsured", spec.sumInsuredZar);
  const [age] = useTurnValue<number>(spec.ageKey ?? "ageYears", spec.ageYears ?? 35);
  const result = runExcessTradeoff({
    planA: spec.planA,
    planB: spec.planB,
    sumInsuredZar: sumInsured,
    ageYears: age,
  });
  if (!result) return null;

  return (
    <section
      data-reply-block="excess-tradeoff"
      aria-label="Excess versus premium trade-off"
      className="rounded-card border border-line/75 bg-shell p-4 text-body"
    >
      <p className="text-callout font-semibold text-ink">Excess trade-off</p>
      <div className="mt-2 grid gap-3 border-t border-line/60 pt-2.5 tabular-nums">
        {result.rows.map((row) => (
          <div key={row.planId} className="grid gap-1">
            <p className="text-callout font-medium text-ink">
              {row.provider} {row.plan}
            </p>
            <p className="text-callout text-catch">{row.finePrintCatch}</p>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-callout">
              <span className="font-semibold text-ink">
                {formatZar(row.monthlyPremiumZar)} / month
              </span>
              <span className="text-ink-muted">
                Excess {formatZar(row.excessZar)} ({row.excessToAnnualPct}% of annual premium)
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function InlineMedicalBreakevenBlock({
  spec,
}: {
  spec: Extract<ReplyLeafBlockSpec, { kind: "medical-breakeven" }>;
}) {
  const [gpVisits] = useTurnValue<number>(
    spec.gpVisitsKey ?? "gpVisits",
    spec.gpVisitsPerYear ?? 4,
  );
  const [specialists] = useTurnValue<number>(
    spec.specialistKey ?? "specialistVisits",
    spec.specialistVisitsPerYear ?? 0,
  );
  const [admissions] = useTurnValue<number>(
    spec.admissionsKey ?? "admissions",
    spec.admissionsPerYear ?? 0,
  );
  const result = runMedicalBreakeven({
    planA: spec.planA,
    planB: spec.planB,
    adults: spec.adults,
    children: spec.children,
    gpVisitsPerYear: gpVisits,
    specialistVisitsPerYear: specialists,
    admissionsPerYear: admissions,
  });
  if (!result) return null;

  const rows = [result.first, result.second];

  return (
    <section
      data-reply-block="medical-breakeven"
      aria-label="Medical year break-even"
      className="rounded-card border border-line/75 bg-shell p-4 text-body"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-callout font-semibold text-ink">12-month cost check</span>
        <span className="text-caption tabular-nums text-ink-muted">
          {gpVisits} GP, {specialists} specialist, {admissions} admission
          {admissions === 1 ? "" : "s"}
        </span>
      </div>
      <div className="mt-2 grid gap-3 border-t border-line/60 pt-2.5 tabular-nums">
        {rows.map((plan) => (
          <div key={plan.planId} className="grid gap-0.5">
            <p className="text-callout font-medium text-ink">
              {plan.scheme} {plan.plan}
            </p>
            <p className="text-callout text-catch">{plan.finePrintCatch}</p>
            <p className="text-callout font-semibold text-ink">
              {formatZar(plan.annualTotalZar)} / year
              <span className="font-normal text-ink-muted">
                {" "}
                (incl. {formatZar(plan.annualShortfallZar)} care)
              </span>
            </p>
          </div>
        ))}
      </div>
      {result.switchAtGpVisits !== null && (
        <p className="mt-2 text-callout text-ink-muted">
          Plans switch at {result.switchAtGpVisits} GP{" "}
          {result.switchAtGpVisits === 1 ? "visit" : "visits"} a year.
        </p>
      )}
    </section>
  );
}

function InlineUnitsBlock({ spec }: { spec: Extract<ReplyLeafBlockSpec, { kind: "units" }> }) {
  const [bound] = useTurnValue<number>(spec.valueKey ?? "__unusedUnits", spec.value);
  const value = spec.valueKey ? bound : spec.value;
  return (
    <div className="rounded-card border border-line/75 bg-shell p-4">
      <Units
        label={spec.label}
        value={value}
        max={spec.max}
        baseline={spec.baseline}
        cols={spec.cols}
        unit={spec.unit}
        note={spec.note}
      />
    </div>
  );
}

function InlineRingBlock({ spec }: { spec: Extract<ReplyLeafBlockSpec, { kind: "ring" }> }) {
  const [bound] = useTurnValue<number>(spec.valueKey ?? "__unusedRing", spec.value);
  const value = spec.valueKey ? bound : spec.value;
  return (
    <div className="rounded-card border border-line/75 bg-shell p-4">
      <Ring
        label={spec.label}
        value={value}
        max={spec.max}
        unit={spec.unit}
        tone={spec.tone}
        note={spec.note}
      />
    </div>
  );
}

function InlineResetBlock({ spec }: { spec: Extract<ReplyLeafBlockSpec, { kind: "reset" }> }) {
  const resetKeys = useResetTurnKeys();
  return (
    <button
      type="button"
      data-reply-block="reset"
      onClick={() => resetKeys(spec.defaults)}
      className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line/75 bg-inset/50 px-3.5 text-callout font-medium text-ink transition-colors duration-micro ease-ui hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <ArrowCounterClockwise aria-hidden className="size-4 shrink-0" />
      <span>{spec.label ?? "Reset controls"}</span>
    </button>
  );
}

function renderLeaf(spec: ReplyLeafBlockSpec) {
  switch (spec.kind) {
    case "gp-compare":
      return (
        <MicroTool
          planA={spec.planA}
          planB={spec.planB}
          stateKey={spec.key}
          initialVisits={spec.initialVisits}
        />
      );
    case "gp-readout":
      return <InlineGpReadoutBlock spec={spec} />;
    case "loan-explorer":
      return <InlineLoanExplorerBlock spec={spec} />;
    case "bond-rate-shock":
      return <InlineBondRateShockBlock spec={spec} />;
    case "excess-tradeoff":
      return <InlineExcessTradeoffBlock spec={spec} />;
    case "medical-breakeven":
      return <InlineMedicalBreakevenBlock spec={spec} />;
    case "quote-check":
      return <QuoteChecklist productId={spec.productId} category={spec.category} />;
    case "control":
      return <InlineControlBlock spec={spec} />;
    case "units":
      return <InlineUnitsBlock spec={spec} />;
    case "ring":
      return <InlineRingBlock spec={spec} />;
    case "reset":
      return <InlineResetBlock spec={spec} />;
  }
}

function renderSpec(spec: ReplyBlockSpec) {
  if (spec.kind !== "group") return renderLeaf(spec);

  const layoutClass =
    spec.layout === "row"
      ? "flex flex-wrap items-start gap-3"
      : spec.layout === "grid"
        ? "grid gap-3"
        : "flex flex-col gap-3";
  const gridStyle =
    spec.layout === "grid"
      ? spec.minColPx
        ? { gridTemplateColumns: `repeat(auto-fit, minmax(${spec.minColPx}px, 1fr))` }
        : spec.cols
          ? { gridTemplateColumns: `repeat(${spec.cols}, minmax(0, 1fr))` }
          : undefined
      : undefined;

  return (
    <div
      data-reply-block="group"
      data-layout={spec.layout}
      role={spec.label ? "group" : undefined}
      aria-label={spec.label}
      className={layoutClass}
      style={gridStyle}
    >
      {spec.items.map((item, idx) => (
        <div
          key={`${item.kind}-${idx}`}
          className={spec.layout === "row" ? "min-w-0 flex-1" : "min-w-0"}
        >
          {renderLeaf(item)}
        </div>
      ))}
    </div>
  );
}

/**
 * Renders one interleaved reply block inline at the reply's surface, rhythm,
 * and alignment. Enforces prefix-continuity (`followsPreviousPrefix`) before
 * keeping the last valid block mounted, surfacing a fixed non-destructive
 * status warning whenever a continuation breaks.
 */
export function InlineReplyBlock({ part }: { part: ReplyBlockPart }) {
  const reduce = useAppReducedMotion();
  const [lastValid, setLastValid] = useState<{
    id: string;
    code: string;
    spec: ReplyBlockSpec;
  } | null>(null);
  const previous = lastValid && lastValid.id === part.id ? lastValid : null;
  const resolved = resolveReplyBlock(part, previous?.spec ?? null, previous?.code ?? null);

  if (
    resolved.spec &&
    (!lastValid || lastValid.id !== part.id || lastValid.code !== part.code) &&
    !resolved.warning
  ) {
    setLastValid({ id: part.id, code: part.code, spec: resolved.spec });
  }

  const spec = resolved.spec;

  if (!spec && resolved.pending) {
    return (
      <div
        role="status"
        aria-label="Preparing interactive block"
        className="my-3 h-14 rounded-card border border-line/60 bg-inset/40"
      />
    );
  }

  return (
    <motion.div
      key={part.id}
      data-reply-block-id={part.id}
      data-entrance-delay={0}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(0, reduce)}
      className="my-3"
    >
      {spec ? renderSpec(spec) : null}
      {resolved.warning && (
        <p role="status" className="mt-2 flex items-center gap-1.5 text-callout text-catch">
          <WarningCircle aria-hidden className="size-4 shrink-0" />
          <span>{resolved.warning}</span>
        </p>
      )}
    </motion.div>
  );
}
