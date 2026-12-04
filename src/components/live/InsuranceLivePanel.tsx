"use client";

import { useId, useMemo, useState } from "react";
import { insuranceAnnual, searchInsurance } from "@/lib/engine/insurance";
import { INSURANCE_PLANS, type InsuranceProduct } from "@/lib/data/insurance-plans";
import { formatZar } from "@/lib/engine/money";
import { MetricCard } from "@/components/cards/MetricCard";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";

export interface InsuranceLiveInput {
  product: InsuranceProduct;
  sumInsuredZar: number;
  ageYears: number;
  maxMonthlyBudgetZar?: number;
}

const AGE_MIN = 18;
const AGE_MAX = 80;
const BUDGET_MIN = 100;
const BUDGET_MAX = 5000;

const SUM_INSURED_RANGE: Record<InsuranceProduct, { min: number; max: number; step: number }> = {
  car: { min: 50000, max: 1500000, step: 5000 },
  building: { min: 100000, max: 5000000, step: 25000 },
  contents: { min: 20000, max: 1000000, step: 5000 },
  life: { min: 50000, max: 2000000, step: 25000 },
};

const PRODUCT_LABEL: Record<InsuranceProduct, string> = {
  car: "Car insurance",
  building: "Home building",
  contents: "Home contents",
  life: "Life cover",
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
  const [sumInsured, setSumInsured] = useState(
    clamp(initial.sumInsuredZar, range.min, range.max),
  );
  const [age, setAge] = useState(clamp(initial.ageYears, AGE_MIN, AGE_MAX));
  const [budget, setBudget] = useState(
    clamp(initial.maxMonthlyBudgetZar ?? 1000, BUDGET_MIN, BUDGET_MAX),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectionId = useId();

  const { quotes } = useMemo(
    () =>
      searchInsurance({
        product: initial.product,
        sumInsuredZar: sumInsured,
        ageYears: age,
        maxMonthlyBudgetZar: budget,
      }),
    [initial.product, sumInsured, age, budget],
  );

  const selected = quotes.find((quote) => quote.planId === selectedId) ?? quotes[0];
  const plan = INSURANCE_PLANS.find((item) => item.id === selected?.planId);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label={`${PRODUCT_LABEL[initial.product]} value`}
          value={sumInsured}
          min={range.min}
          max={range.max}
          step={range.step}
          onChange={setSumInsured}
          format={formatZar}
        />
        <Slider label="Policyholder age" value={age} min={AGE_MIN} max={AGE_MAX} onChange={setAge} />
        <Slider
          label="Monthly budget"
          value={budget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={50}
          onChange={setBudget}
          format={formatZar}
        />
      </div>

      <div className="flex flex-col gap-2">
        {quotes.map((quote) => (
          <LiveOptionRow
            key={quote.planId}
            title={`${quote.provider} ${quote.plan}`}
            subtitle={quote.withinBudget ? "Within budget" : "Over your budget"}
            amount={formatZar(quote.monthlyPremiumZar)}
            amountNote={`excess ${formatZar(quote.excessZar)}`}
            selected={quote.planId === selected?.planId}
            selectionId={selectionId}
            onSelect={() => setSelectedId(quote.planId)}
          />
        ))}
      </div>

      {plan && selected && (
        <>
          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <MetricCard
              variant="row"
              label="Excess per claim"
              value={formatZar(selected.excessZar)}
              hint="What you pay towards each claim."
              tone="amber"
            />
            <MetricCard
              variant="row"
              label="A year of cover"
              value={formatZar(insuranceAnnual(plan, sumInsured, age))}
              hint="Twelve times the monthly premium at this sum insured."
            />
          </div>
          <p className="text-body text-ink-muted">{plan.highlight}</p>
          <div className="border-t border-line pt-4">
            <LockQuoteButton
              productId={selected.planId}
              category="insurance"
              provider={selected.provider}
              name={selected.plan}
              monthlyZar={selected.monthlyPremiumZar}
              inputs={{
                product: initial.product,
                sumInsuredZar: sumInsured,
                ageYears: age,
                maxMonthlyBudgetZar: budget,
              }}
              turnId={turnId}
              disabled={!verified}
            />
          </div>
        </>
      )}
    </div>
  );
}
