"use client";

import { useId, useMemo, useState } from "react";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  annualShortfall,
  DEFAULT_EVENT_MIX,
  eventShare,
  searchMedical,
} from "@/lib/engine/medical";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { Slider } from "@/components/ui/Slider";
import { clamp } from "@/lib/numbers";
import type { Profile } from "@/lib/profile";
import { CatchCard, DetailCard, SelectedDetailShell } from "./DetailCard";
import { LiveOptionRow } from "./LiveOptionRow";
import { LockQuoteButton } from "./LockQuoteButton";
import { RiskBalance } from "./RiskBalance";
import { WhatIfControls } from "./WhatIfControls";

export interface MedicalLiveInput {
  children: number;
  maxMonthlyBudgetZar?: number;
}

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
  const [children, setChildren] = useState(clamp(initial.children, 0, CHILD_MAX));
  const [budget, setBudget] = useState(
    clamp(initial.maxMonthlyBudgetZar ?? 3000, BUDGET_MIN, BUDGET_MAX),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectionId = useId();

  const reset = () => {
    setChildren(clamp(initial.children, 0, CHILD_MAX));
    setBudget(clamp(initial.maxMonthlyBudgetZar ?? 3000, BUDGET_MIN, BUDGET_MAX));
    setSelectedId(null);
  };

  const { options } = useMemo(
    () => searchMedical({ children, maxMonthlyBudgetZar: budget }),
    [children, budget],
  );

  const selected = options.find((option) => option.planId === selectedId) ?? options[0];
  const plan = MEDICAL_PLANS.find((item) => item.id === selected?.planId);
  const userChronicZar = profile.chronicMonthlyZar > 0;
  const chronicZar = userChronicZar
    ? profile.chronicMonthlyZar
    : DEFAULT_EVENT_MIX.chronicMonthlyZar;

  const annualPremiumZar = selected ? toZar(toCents(selected.monthlyPremiumZar) * 12) : 0;
  const annualCareZar = plan
    ? annualShortfall(plan, {
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: chronicZar,
      })
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <WhatIfControls
        summary={
          plan && selected ? (
            <>
              <span className="font-medium text-ink">
                {selected.scheme} {selected.plan}
              </span>
              <span className="text-ink-subtle"> · </span>
              <span className="figure text-ink">{formatZar(selected.monthlyPremiumZar)}</span>
              <span className="text-ink-subtle"> / mo</span>
              <span className="text-ink-subtle"> · </span>
              <span className="figure text-warn">{formatZar(annualCareZar)}</span>
              <span className="whitespace-nowrap text-ink-subtle"> a year out-of-pocket</span>
            </>
          ) : null
        }
        onReset={reset}
      >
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
      </WhatIfControls>

      {plan && selected && (
        <RiskBalance
          title="Premium vs out-of-pocket"
          left={{ label: "Annual premium", amountZar: annualPremiumZar }}
          right={{ label: "Expected out-of-pocket, year", amountZar: annualCareZar }}
          caption={`Assumes 4 GP visits, 2 specialist visits and ${formatZar(chronicZar)} of chronic medication a month. The premium is payable whether or not you claim.`}
        />
      )}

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
            provider={option.scheme}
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
                  label: "Expected co-payment",
                  value: formatZar(eventShare(plan, "gp_visit")),
                  warn: true,
                  hint: "Your share of a R750 GP visit at the scheme rate.",
                },
                {
                  label: "Network hospitals",
                  value: "Not yet available",
                  hint: "Networks change often and differ by province. Check the scheme's own hospital list.",
                },
              ]}
            />
          </SelectedDetailShell>
          <div>
            <LockQuoteButton
              productId={selected.planId}
              category="medical"
              provider={selected.scheme}
              name={selected.plan}
              monthlyZar={selected.monthlyPremiumZar}
              inputs={{ children, maxMonthlyBudgetZar: budget }}
              finePrintCatch={selected.finePrintCatch}
              riskLabel="Expected out-of-pocket, year"
              riskZar={annualCareZar}
              turnId={turnId}
              disabled={!verified}
            />
          </div>
        </>
      )}
    </div>
  );
}
