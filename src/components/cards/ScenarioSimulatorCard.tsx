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
    {
      label: "Your share",
      value: formatZar(outOfPocketZar),
      tone: outOfPocketZar > 0 ? ("warn" as const) : ("verify" as const),
    },
  ];

  return (
    <Card as="article" className="card-specular flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:p-6">
      <header>
        <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
          {scenario}
        </p>
        <h3 className="mt-2 font-sans text-[1.375rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
          {plan}
        </h3>
      </header>

      <dl className="flex flex-col gap-2 border-y border-line py-3 text-callout">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline gap-2">
            <dt className="text-ink-muted">{row.label}</dt>
            <span aria-hidden className="leader" />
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
