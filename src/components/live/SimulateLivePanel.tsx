"use client";

import { useMemo, useState } from "react";
import { MEDICAL_PLANS, SCENARIOS, type MedicalScenario } from "@/lib/data/medical-schemes";
import { outOfPocket } from "@/lib/engine/medical";
import { formatZar } from "@/lib/engine/money";
import { Segmented } from "@/components/ui/Segmented";
import { Callout } from "@/components/ui/Callout";
import { DetailCard, SelectedDetailShell } from "./DetailCard";
import { draftString, liveDraftKey, readLiveDraft, usePersistLiveDraft } from "./useLiveDraft";

export interface SimulateLiveInput {
  planId: string;
  scenario: MedicalScenario;
}

const SCENARIO_KEYS = Object.keys(SCENARIOS) as MedicalScenario[];

/**
 * Scenario switcher for a simulation turn: the same plan, every benchmark
 * event, recomputed on the device. A simulation is not a lockable quote, so
 * this panel carries no lock action.
 */
export function SimulateLivePanel({
  initial,
  turnId,
}: {
  initial: SimulateLiveInput;
  turnId?: string | null;
}) {
  const draftKey = liveDraftKey(turnId, "simulate");
  const [draft] = useState(() => readLiveDraft(draftKey));
  const [scenario, setScenario] = useState<MedicalScenario>(() => {
    const stored = draftString(draft, "scenario", null);
    return stored && (SCENARIO_KEYS as readonly string[]).includes(stored)
      ? (stored as MedicalScenario)
      : initial.scenario;
  });
  usePersistLiveDraft(draftKey, { scenario });
  const plan = useMemo(
    () => MEDICAL_PLANS.find((item) => item.id === initial.planId),
    [initial.planId],
  );
  const result = useMemo(() => (plan ? outOfPocket(plan, scenario) : null), [plan, scenario]);
  if (!plan || !result) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="squircle flex flex-col gap-4 rounded-row border border-line/60 bg-shell p-4 shadow-link-widget sm:p-5">
        <div>
          <p className="text-footnote font-medium text-ink">
            {plan.scheme} {plan.plan}
          </p>
          <p className="mt-1 max-w-[58ch] text-footnote text-ink-muted">
            Pick an event. The scheme’s share and yours recompute from the same benchmark costs.
          </p>
        </div>
        <Segmented
          label="Healthcare scenario"
          value={scenario}
          onValueChange={setScenario}
          options={SCENARIO_KEYS.map((key) => ({ value: key, label: SCENARIOS[key].label }))}
          className="flex w-full flex-wrap"
        />
      </div>

      <SelectedDetailShell>
        <Callout tone="catch">
          Simulation uses typical benchmark costs, not a quote for your specific treatment.
        </Callout>
        <DetailCard
          rows={[
            { label: "Benchmark cost", value: formatZar(result.typicalCostZar) },
            { label: "Scheme pays", value: formatZar(result.medicalAidPaysZar) },
            {
              label: "Your share",
              value: formatZar(result.outOfPocketZar),
              warn: result.outOfPocketZar > 0,
              hint:
                result.outOfPocketSharePct > 0
                  ? `${result.outOfPocketSharePct}% of the benchmark bill is yours.`
                  : "The scheme covers this benchmark in full.",
            },
          ]}
        />
      </SelectedDetailShell>
    </div>
  );
}
