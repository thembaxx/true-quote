"use client";

import { useMemo, useState } from "react";
import { householdTotal, type HouseholdInput } from "@/lib/engine/household";
import type { InsuranceProduct } from "@/lib/data/insurance-plans";
import { DEFAULT_EVENT_MIX } from "@/lib/engine/medical";
import { formatZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { Stepper } from "@/components/ui/Stepper";
import { clamp } from "@/lib/numbers";
import { CrossCategoryMock } from "@/components/CrossCategoryMock";
import { DetailCard, SelectedDetailShell } from "./DetailCard";
import { LockQuoteButton } from "./LockQuoteButton";
import { WhatIfControls } from "./WhatIfControls";
import {
  draftNumber,
  liveDraftKey,
  useScenarioDraft,
  useDeferredSnapshot,
  usePersistLiveDraft,
} from "./useLiveDraft";

export type HouseholdLiveInput = HouseholdInput;

/**
 * A full-width group heading inside the controls grid, so the household
 * panel sequences its controls by part (household, care, insurance, loan)
 * instead of presenting every control as one flat decision (P3).
 */
function GroupHeading({ children }: { children: string }) {
  return (
    <h3 className="col-span-full font-sans text-footnote font-semibold text-ink">{children}</h3>
  );
}

const SUM_INSURED_RANGE: Record<InsuranceProduct, { min: number; max: number; step: number }> = {
  car: { min: 50000, max: 1500000, step: 5000 },
  building: { min: 100000, max: 5000000, step: 25000 },
  contents: { min: 20000, max: 1000000, step: 5000 },
  life: { min: 50000, max: 2000000, step: 25000 },
  phone: { min: 1, max: 60000, step: 1 },
};

/**
 * Recomputes the whole household total on the device. Each part locks through
 * its own category engine (the decision endpoint re-derives that category
 * from these same inputs), so a tweaked household figure is checked exactly
 * like a tweaked single-category figure.
 */
export function HouseholdLivePanel({
  initial,
  turnId,
  verified = true,
}: {
  initial: HouseholdLiveInput;
  turnId?: string | null;
  verified?: boolean;
}) {
  const draftKey = liveDraftKey(turnId, "household");
  const draft = useScenarioDraft(draftKey);
  const [children, setChildren] = useState(() =>
    draftNumber(draft, "children", clamp(initial.children, 0, 10), 0, 10),
  );
  const [adults, setAdults] = useState(() =>
    draftNumber(draft, "adults", clamp(initial.adults ?? 1, 1, 6), 1, 6),
  );
  const [budget, setBudget] = useState(() =>
    draftNumber(draft, "budget", clamp(initial.monthlyBudgetZar, 500, 50000), 500, 50000),
  );
  const [gpVisits, setGpVisits] = useState(() =>
    draftNumber(
      draft,
      "gpVisits",
      clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24),
      0,
      24,
    ),
  );
  const [specialistVisits, setSpecialistVisits] = useState(() =>
    draftNumber(
      draft,
      "specialistVisits",
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12),
      0,
      12,
    ),
  );
  const [chronicZar, setChronicZar] = useState(() =>
    draftNumber(
      draft,
      "chronicZar",
      clamp(initial.chronicMonthlyZar ?? DEFAULT_EVENT_MIX.chronicMonthlyZar, 0, 25000),
      0,
      25000,
    ),
  );
  const insuranceRange = initial.insurance ? SUM_INSURED_RANGE[initial.insurance.product] : null;
  const [sumInsured, setSumInsured] = useState(() =>
    draftNumber(
      draft,
      "sumInsured",
      initial.insurance && insuranceRange
        ? clamp(initial.insurance.sumInsuredZar, insuranceRange.min, insuranceRange.max)
        : 0,
      insuranceRange?.min ?? 0,
      insuranceRange?.max ?? 0,
    ),
  );
  const [principal, setPrincipal] = useState(() =>
    draftNumber(
      draft,
      "principal",
      initial.loan ? clamp(initial.loan.principalZar, 1000, 500000) : 0,
      1000,
      500000,
    ),
  );
  const [term, setTerm] = useState(() =>
    draftNumber(draft, "term", initial.loan ? clamp(initial.loan.termMonths, 6, 72) : 12, 6, 72),
  );
  usePersistLiveDraft(draftKey, {
    children,
    adults,
    budget,
    gpVisits,
    specialistVisits,
    chronicZar,
    sumInsured,
    principal,
    term,
  });

  const reset = () => {
    setChildren(clamp(initial.children, 0, 10));
    setAdults(clamp(initial.adults ?? 1, 1, 6));
    setBudget(clamp(initial.monthlyBudgetZar, 500, 50000));
    setGpVisits(clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24));
    setSpecialistVisits(
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12),
    );
    setChronicZar(
      clamp(initial.chronicMonthlyZar ?? DEFAULT_EVENT_MIX.chronicMonthlyZar, 0, 25000),
    );
    if (initial.insurance && insuranceRange) {
      setSumInsured(clamp(initial.insurance.sumInsuredZar, insuranceRange.min, insuranceRange.max));
    }
    if (initial.loan) {
      setPrincipal(clamp(initial.loan.principalZar, 1000, 500000));
      setTerm(clamp(initial.loan.termMonths, 6, 72));
    }
  };

  const changed =
    children !== clamp(initial.children, 0, 10) ||
    adults !== clamp(initial.adults ?? 1, 1, 6) ||
    budget !== clamp(initial.monthlyBudgetZar, 500, 50000) ||
    gpVisits !== clamp(initial.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear, 0, 24) ||
    specialistVisits !==
      clamp(initial.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear, 0, 12) ||
    chronicZar !==
      clamp(initial.chronicMonthlyZar ?? DEFAULT_EVENT_MIX.chronicMonthlyZar, 0, 25000) ||
    (initial.insurance && insuranceRange
      ? sumInsured !==
        clamp(initial.insurance.sumInsuredZar, insuranceRange.min, insuranceRange.max)
      : false) ||
    (initial.loan
      ? principal !== clamp(initial.loan.principalZar, 1000, 500000) ||
        term !== clamp(initial.loan.termMonths, 6, 72)
      : false);

  // Controls bind the immediate states above; the household engine runs on
  // a deferred copy of the assembled input, so a scrub re-renders cheaply
  // per tick while the three category searches settle in a background
  // render. Every figure derived from the result — totals, detail rows,
  // unpriced notes — and each line's lock evidence read that deferred
  // snapshot, so a figure on screen always matches the inputs that priced
  // it; shortlisting disables while a settle is pending.
  const input = useMemo<HouseholdInput>(
    () => ({
      children,
      adults,
      monthlyBudgetZar: budget,
      gpVisitsPerYear: gpVisits,
      specialistVisitsPerYear: specialistVisits,
      chronicMonthlyZar: chronicZar,
      ...(initial.insurance
        ? {
            insurance: {
              product: initial.insurance.product,
              sumInsuredZar: sumInsured,
              ageYears: initial.insurance.ageYears,
            },
          }
        : {}),
      ...(initial.loan ? { loan: { principalZar: principal, termMonths: term } } : {}),
    }),
    [
      children,
      adults,
      budget,
      gpVisits,
      specialistVisits,
      chronicZar,
      initial.insurance,
      initial.loan,
      sumInsured,
      principal,
      term,
    ],
  );
  const { snapshot: deferredInput, pending } = useDeferredSnapshot(input);
  const result = useMemo(() => householdTotal(deferredInput), [deferredInput]);
  const crossCategoryMockEnabled = process.env.NEXT_PUBLIC_BET_CROSS_CATEGORY?.trim() === "1";

  const lockInputsFor = (category: "medical" | "insurance" | "credit"): Record<string, unknown> => {
    if (category === "medical") {
      return {
        children: deferredInput.children,
        adults: deferredInput.adults,
        maxMonthlyBudgetZar: deferredInput.monthlyBudgetZar,
      };
    }
    if (category === "insurance" && deferredInput.insurance) {
      return {
        product: deferredInput.insurance.product,
        sumInsuredZar: deferredInput.insurance.sumInsuredZar,
        ageYears: deferredInput.insurance.ageYears,
        maxMonthlyBudgetZar: deferredInput.monthlyBudgetZar,
      };
    }
    return {
      principalZar: deferredInput.loan?.principalZar ?? 0,
      termMonths: deferredInput.loan?.termMonths ?? 0,
      monthlyBudgetZar: deferredInput.monthlyBudgetZar,
    };
  };

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      {pending && (
        <p role="status" className="sr-only">
          Updating figures
        </p>
      )}
      <WhatIfControls
        pending={pending}
        changed={changed}
        summary={
          <>
            <span className="figure text-ink">{formatZar(result.monthlyTotalZar)}</span>
            <span className="text-ink-subtle"> a month, </span>
            <span className="figure text-ink">{formatZar(result.annualTotalZar)}</span>
            <span className="text-ink-subtle"> a year</span>
          </>
        }
        onReset={reset}
      >
        <GroupHeading>Household</GroupHeading>
        <Stepper
          label="Adults"
          value={adults}
          min={1}
          max={6}
          onChange={setAdults}
          format={(v) => (v === 1 ? "1 adult" : `${v} adults`)}
        />
        <Stepper
          label="Children"
          value={children}
          min={0}
          max={10}
          onChange={setChildren}
          format={(v) => (v === 1 ? "1 child" : `${v} children`)}
        />
        <Slider
          label="Monthly budget"
          value={budget}
          min={500}
          max={50000}
          step={250}
          onChange={setBudget}
          format={formatZar}
          numeric
        />
        <GroupHeading>Care in a year</GroupHeading>
        <Stepper
          label="GP visits a year"
          value={gpVisits}
          min={0}
          max={24}
          onChange={setGpVisits}
          format={(v) => `${v}`}
        />
        <Stepper
          label="Specialist visits a year"
          value={specialistVisits}
          min={0}
          max={12}
          onChange={setSpecialistVisits}
          format={(v) => `${v}`}
        />
        <Slider
          label="Chronic medication a month"
          value={chronicZar}
          min={0}
          max={25000}
          step={50}
          onChange={setChronicZar}
          format={formatZar}
          numeric
        />
        {initial.insurance && insuranceRange && (
          <>
            <GroupHeading>Insurance</GroupHeading>
            <Slider
              label="Cover amount"
              value={sumInsured}
              min={insuranceRange.min}
              max={insuranceRange.max}
              step={insuranceRange.step}
              onChange={setSumInsured}
              format={formatZar}
              numeric
            />
          </>
        )}
        {initial.loan && (
          <>
            <GroupHeading>Loan</GroupHeading>
            <Slider
              label="Loan amount"
              value={principal}
              min={1000}
              max={500000}
              step={1000}
              onChange={setPrincipal}
              format={formatZar}
              numeric
            />
            <Slider
              label="Loan term"
              value={term}
              min={6}
              max={72}
              step={6}
              onChange={setTerm}
              format={(v) => (v % 12 === 0 ? `${v / 12} years` : `${v} months`)}
              numeric={{ suffix: "months" }}
            />
          </>
        )}
      </WhatIfControls>

      <SelectedDetailShell>
        <DetailCard
          rows={[
            ...result.parts.map((part) => ({
              label: `${part.provider} ${part.name}`,
              value: `${formatZar(part.monthlyZar)}/mo`,
              hint: `${formatZar(part.annualZar)} over a year. ${part.finePrintCatch}`,
            })),
            {
              label: "Monthly total",
              value: formatZar(result.monthlyTotalZar),
              warn: !result.withinBudget,
              hint: result.withinBudget
                ? `${formatZar(result.budgetGapZar)} a month under your budget.`
                : `${formatZar(Math.abs(result.budgetGapZar))} a month over your budget.`,
            },
            { label: "Annual total", value: formatZar(result.annualTotalZar) },
          ]}
        />
        {result.unpriced.length > 0 && (
          <p className="px-1 text-footnote text-warn">
            Not priced, so excluded from the total:{" "}
            {result.unpriced.map((item) => item.reason).join(" ")}
          </p>
        )}
      </SelectedDetailShell>

      {crossCategoryMockEnabled && <CrossCategoryMock parts={result.parts} />}

      <div className="flex flex-col gap-2">
        {result.parts.map((part) => (
          <LockQuoteButton
            key={`${part.category}:${part.productId}`}
            productId={part.productId}
            category={part.category}
            provider={part.provider}
            name={part.name}
            monthlyZar={part.monthlyZar}
            inputs={lockInputsFor(part.category)}
            finePrintCatch={part.finePrintCatch}
            riskLabel="Over a year"
            riskZar={part.annualZar}
            turnId={turnId}
            disabled={!verified || pending}
          />
        ))}
      </div>
    </div>
  );
}
