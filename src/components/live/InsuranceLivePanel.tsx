"use client";

import { useId, useMemo, useState } from "react";
import { searchInsurance } from "@/lib/engine/insurance";
import { INSURANCE_PLANS, type InsuranceProduct } from "@/lib/data/insurance-plans";
import { formatZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import { CatchCard, DetailCard, SelectedDetailShell } from "./DetailCard";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";
import { RiskBalance } from "./RiskBalance";
import { WhatIfControls } from "./WhatIfControls";
import { BudgetControl, budgetSubtitle } from "./BudgetControl";
import {
  draftNullableNumber,
  draftNumber,
  draftString,
  liveDraftKey,
  useScenarioDraft,
  useDeferredSnapshot,
  usePersistLiveDraft,
} from "./useLiveDraft";

export interface InsuranceLiveInput {
  product: InsuranceProduct;
  sumInsuredZar: number;
  /** Absent for phone turns, whose premium does not depend on age. */
  ageYears?: number;
  maxMonthlyBudgetZar?: number;
}

const AGE_MIN = 18;
const AGE_MAX = 80;
const BUDGET_MIN = 100;
const BUDGET_MAX = 20000;
const SUGGESTED_BUDGET = 1000;

const SUM_INSURED_RANGE: Record<InsuranceProduct, { min: number; max: number; step: number }> = {
  car: { min: 50000, max: 1500000, step: 5000 },
  building: { min: 100000, max: 5000000, step: 25000 },
  contents: { min: 20000, max: 1000000, step: 5000 },
  life: { min: 50000, max: 2000000, step: 25000 },
  phone: { min: 1, max: 60000, step: 1 },
};

const PRODUCT_LABEL: Record<InsuranceProduct, string> = {
  car: "Car insurance",
  building: "Home building",
  contents: "Home contents",
  life: "Life cover",
  phone: "Phone cover",
};

/** Recomputes premiums as the sum insured, age and budget change. */
export function InsuranceLivePanel({
  initial,
  turnId,
  verified = true,
}: {
  initial: InsuranceLiveInput;
  turnId?: string | null;
  verified?: boolean;
}) {
  const range = SUM_INSURED_RANGE[initial.product];
  // Phone premiums do not depend on age (the intake never asks it), so the panel must not
  // invent one: no age slider, and no ageYears in the search or the lock evidence.
  const isPhone = initial.product === "phone";
  const draftKey = liveDraftKey(turnId, "insurance");
  const draft = useScenarioDraft(draftKey);
  const [sumInsured, setSumInsured] = useState(() =>
    draftNumber(
      draft,
      "sumInsured",
      clamp(initial.sumInsuredZar, range.min, range.max),
      range.min,
      range.max,
    ),
  );
  const [age, setAge] = useState(() =>
    draftNumber(draft, "age", clamp(initial.ageYears ?? 35, AGE_MIN, AGE_MAX), AGE_MIN, AGE_MAX),
  );
  const [budget, setBudget] = useState<number | null>(() =>
    draftNullableNumber(
      draft,
      "budget",
      initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
      BUDGET_MIN,
      BUDGET_MAX,
    ),
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    draftString(draft, "selectedId", null),
  );
  const selectionId = useId();
  usePersistLiveDraft(draftKey, { sumInsured, age, budget, selectedId });

  const reset = () => {
    setSumInsured(clamp(initial.sumInsuredZar, range.min, range.max));
    setAge(clamp(initial.ageYears ?? 35, AGE_MIN, AGE_MAX));
    setBudget(
      initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX),
    );
    setSelectedId(null);
  };

  // Memoised snapshot, priced via the shared deferred helper: sliders bind
  // the immediate states, the search and lock evidence read the deferred
  // copy, so budget marking and excess figures settle together.
  const searchInput = useMemo(
    () => ({
      product: initial.product,
      sumInsuredZar: sumInsured,
      ...(isPhone ? {} : { ageYears: age }),
      ...(budget === null ? {} : { maxMonthlyBudgetZar: budget }),
    }),
    [initial.product, sumInsured, age, budget, isPhone],
  );
  const { snapshot: deferredInput, pending } = useDeferredSnapshot(searchInput);
  const { quotes, caveats } = useMemo(() => searchInsurance(deferredInput), [deferredInput]);

  const selected = quotes.find((quote) => quote.planId === selectedId) ?? quotes[0];
  const plan = INSURANCE_PLANS.find((item) => item.id === selected?.planId);
  const annualPremiumZar = selected?.annualPremiumZar ?? 0;
  const changed =
    sumInsured !== clamp(initial.sumInsuredZar, range.min, range.max) ||
    age !== clamp(initial.ageYears ?? 35, AGE_MIN, AGE_MAX) ||
    budget !==
      (initial.maxMonthlyBudgetZar === undefined
        ? null
        : clamp(initial.maxMonthlyBudgetZar, BUDGET_MIN, BUDGET_MAX)) ||
    selectedId !== null;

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
          plan && selected ? (
            <>
              <span className="font-medium text-ink">{selected.provider}</span>
              <span className="text-ink-subtle">, </span>
              <span className="text-ink">{selected.plan}</span>
              <span className="text-ink-subtle">, </span>
              <span className="figure text-ink">{formatZar(selected.monthlyPremiumZar)}</span>
              <span className="text-ink-subtle">/mo</span>
              <span className="text-ink-subtle">, </span>
              <span className="figure text-catch">{formatZar(selected.excessZar)}</span>
              <span className="text-ink-subtle"> excess</span>
            </>
          ) : null
        }
        onReset={reset}
      >
        <Slider
          label={`${PRODUCT_LABEL[initial.product]} value`}
          value={sumInsured}
          min={range.min}
          max={range.max}
          step={range.step}
          onChange={setSumInsured}
          format={formatZar}
          numeric
        />
        {!isPhone && (
          <Slider
            label="Policyholder age"
            value={age}
            min={AGE_MIN}
            max={AGE_MAX}
            onChange={setAge}
            format={(v) => `${v} yrs`}
            numeric={{ suffix: "yrs" }}
          />
        )}
        <BudgetControl
          budget={budget}
          onChange={setBudget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={50}
          suggested={SUGGESTED_BUDGET}
        />
      </WhatIfControls>

      {!selected && <p className="text-body text-ink-muted">{caveats.join(" ")}</p>}
      {plan && selected && (
        <RiskBalance
          title="Premium vs excess"
          mode="compare"
          left={{ label: "Annual premium", amountZar: annualPremiumZar }}
          right={{ label: "First damage excess", amountZar: selected.excessZar }}
          caption="Assumes no claims in the annual premium. The first damage excess shown is for claims after day 90."
        />
      )}

      <div className="flex flex-col gap-2">
        {quotes.map((quote) => (
          <LiveOptionRow
            key={quote.planId}
            title={`${quote.provider} ${quote.plan}`}
            subtitle={budgetSubtitle(quote.withinBudget)}
            amount={formatZar(quote.monthlyPremiumZar)}
            amountNote={`excess ${formatZar(quote.excessZar)}`}
            selected={quote.planId === selected?.planId}
            selectionId={selectionId}
            onSelect={() => setSelectedId(quote.planId)}
            provider={quote.provider}
          />
        ))}
      </div>

      {plan && selected && (
        <>
          <SelectedDetailShell>
            <CatchCard text={selected.finePrintCatch} />
            <DetailCard
              rows={[
                {
                  label: "First damage excess",
                  value: formatZar(selected.excessZar),
                  warn: true,
                  hint: "Repeat claims and early claims can cost more.",
                },
                { label: "Annual premium", value: formatZar(annualPremiumZar) },
                {
                  label: "Cover",
                  value: `${PRODUCT_LABEL[initial.product]}, ${formatZar(deferredInput.sumInsuredZar)}`,
                },
              ]}
            />
            <p className="px-1 text-footnote text-ink-muted">{plan.highlight}</p>
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.planId}
              category="insurance"
              provider={selected.provider}
              name={selected.plan}
              monthlyZar={selected.monthlyPremiumZar}
              inputs={{ ...deferredInput }}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="First damage excess"
              riskZar={selected.excessZar}
              turnId={turnId}
              disabled={!verified || pending}
            />
          </div>
        </>
      )}
    </div>
  );
}
