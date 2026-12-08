"use client";

import { Card } from "@/components/ui/Card";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { formatZar } from "@/lib/engine/money";

/** What a single health event would cost the household, with the benchmark stated. */
export function ScenarioSimulatorCard({
  plan,
  scenario,
  typicalCostZar,
  medicalAidPaysZar,
  outOfPocketZar,
  outOfPocketSharePct,
  caveat,
}: {
  plan: string;
  scenario: string;
  typicalCostZar: number;
  medicalAidPaysZar: number;
  outOfPocketZar: number;
  outOfPocketSharePct?: number;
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
    ...(outOfPocketSharePct !== undefined
      ? [
          {
            label: "Your share of the bill",
            value: `${outOfPocketSharePct}%`,
            tone: outOfPocketSharePct > 0 ? ("warn" as const) : ("verify" as const),
          },
        ]
      : []),
  ];

  return (
    <Card as="article" className="flex h-full flex-col gap-3 p-3">
      <header className="flex items-center gap-3.5 rounded-row bg-inset px-4 py-3.5">
        <ProviderTile name={plan} size="lg" />
        <div className="min-w-0">
          <p className="text-caption leading-none text-ink-subtle">{scenario}</p>
          <h3 className="mt-1 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {plan}
          </h3>
        </div>
      </header>

      <Callout tone="catch">{caveat}</Callout>

      <dl className="flex flex-col divide-y divide-line/70 rounded-row bg-inset px-4 py-1.5 text-callout">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd>
              <Figure value={row.value} size="row" tone={row.tone} />
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
