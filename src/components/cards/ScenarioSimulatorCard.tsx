"use client";

import { Card } from "@/components/ui/Card";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { formatZar } from "@/lib/engine/money";

/** What a single health event would cost the household, with the benchmark stated. */
export function ScenarioSimulatorCard({
  plan,
  scenario,
  typicalCostZar,
  medicalAidPaysZar,
  outOfPocketZar,
  caveat,
}: {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  medicalAidPaysZar: number;
  outOfPocketZar: number;
  caveat: string;
}) {
  const rows = [
    { label: "Benchmark cost", value: formatZar(typicalCostZar), tone: "ink" as const },
    { label: "Scheme pays", value: formatZar(medicalAidPaysZar), tone: "verify" as const },
    { label: "Your share", value: formatZar(outOfPocketZar), tone: "warn" as const },
  ];

  return (
    <Card as="article" className="flex h-full flex-col gap-4 p-5">
      <header>
        <p className="font-mono text-micro uppercase text-ink-subtle">{scenario}</p>
        <h3 className="mt-1.5 text-title-3 font-semibold text-ink">{plan}</h3>
      </header>

      <dl className="grid grid-cols-3 gap-2 border-y border-line py-3">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-caption text-ink-muted">{row.label}</dt>
            <dd>
              <Figure value={row.value} size="row" tone={row.tone} />
            </dd>
          </div>
        ))}
      </dl>

      <Callout tone="catch">{caveat}</Callout>
    </Card>
  );
}
