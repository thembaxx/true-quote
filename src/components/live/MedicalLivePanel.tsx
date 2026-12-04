"use client";

import { useId, useMemo, useState } from "react";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { annualShortfall, DEFAULT_EVENT_MIX, eventShare, searchMedical } from "@/lib/engine/medical";
import { formatZar } from "@/lib/engine/money";
import { MetricCard } from "@/components/cards/MetricCard";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import type { Profile } from "@/lib/profile";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";

export interface MedicalLiveInput {
  mainMemberAge: number;
  children: number;
  maxMonthlyBudgetZar?: number;
}

const AGE_MIN = 18;
const AGE_MAX = 80;
const CHILD_MAX = 10;
const BUDGET_MIN = 500;
const BUDGET_MAX = 10000;

/** Recomputes medical aid premiums and cover gaps on the device as the sliders move. */
export function MedicalLivePanel({
  initial,
  profile,
  turnId,
  verified = true,
}: {
  initial: MedicalLiveInput;
  profile: Profile;
  turnId?: string | null;
  verified?: boolean;
}) {
  const [age, setAge] = useState(clamp(initial.mainMemberAge, AGE_MIN, AGE_MAX));
  const [children, setChildren] = useState(clamp(initial.children, 0, CHILD_MAX));
  const [budget, setBudget] = useState(
    clamp(initial.maxMonthlyBudgetZar ?? 3000, BUDGET_MIN, BUDGET_MAX),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectionId = useId();

  const { options } = useMemo(
    () => searchMedical({ mainMemberAge: age, children, maxMonthlyBudgetZar: budget }),
    [age, children, budget],
  );

  const selected = options.find((option) => option.planId === selectedId) ?? options[0];
  const plan = MEDICAL_PLANS.find((item) => item.id === selected?.planId);
  const userChronicZar = profile.chronicMonthlyZar > 0;
  const chronicZar = userChronicZar ? profile.chronicMonthlyZar : DEFAULT_EVENT_MIX.chronicMonthlyZar;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider label="Main member age" value={age} min={AGE_MIN} max={AGE_MAX} onChange={setAge} />
        <Slider
          label="Children"
          value={children}
          min={0}
          max={CHILD_MAX}
          onChange={setChildren}
          format={(value) => (value === 1 ? "1 child" : `${value} children`)}
        />
        <Slider
          label="Monthly budget"
          value={budget}
          min={BUDGET_MIN}
          max={BUDGET_MAX}
          step={100}
          onChange={setBudget}
          format={formatZar}
        />
      </div>

      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <LiveOptionRow
            key={option.planId}
            title={`${option.scheme} ${option.plan}`}
            subtitle={option.withinBudget ? "Within budget" : "Over your budget"}
            amount={formatZar(option.monthlyPremiumZar)}
            amountNote="a month"
            selected={option.planId === selected?.planId}
            selectionId={selectionId}
            onSelect={() => setSelectedId(option.planId)}
          />
        ))}
      </div>

      {plan && selected && (
        <>
          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <MetricCard
              variant="row"
              label="Co-payment"
              value={formatZar(eventShare(plan, "gp_visit"))}
              hint="Your share of a R750 GP visit at the scheme rate."
              tone="amber"
            />
            <MetricCard
              variant="row"
              label="Annual gap"
              value={formatZar(
                annualShortfall(plan, {
                  gpVisitsPerYear: 4,
                  specialistVisitsPerYear: 2,
                  chronicMonthlyZar: chronicZar,
                }),
              )}
              hint={`Assumes 4 GP visits, 2 specialist visits and 12 months of chronic medication at ${formatZar(chronicZar)}${userChronicZar ? "" : " a month, the benchmark figure"}.`}
            />
          </div>
          <MetricCard
            variant="row"
            label="Network hospitals"
            value="Not yet available"
            hint="Networks change often and differ by province. Check the scheme's own hospital list."
          />
          <div className="border-t border-line pt-4">
            <LockQuoteButton
              productId={selected.planId}
              category="medical"
              provider={selected.scheme}
              name={selected.plan}
              monthlyZar={selected.monthlyPremiumZar}
              inputs={{ mainMemberAge: age, children, maxMonthlyBudgetZar: budget }}
              turnId={turnId}
              disabled={!verified}
            />
          </div>
        </>
      )}
    </div>
  );
}
