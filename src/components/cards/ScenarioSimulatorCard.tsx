"use client";

import { Card } from "@/components/ui/Card";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { providerInitials } from "@/components/ui/ProviderMark";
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
    <Card
      as="article"
      className="card-specular flex h-full flex-col gap-4 rounded-card border border-line bg-surface p-card sm:p-card-md"
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-card-sm bg-brand-900 text-[15px] font-semibold tracking-[-0.02em] text-brand-200"
        >
          {providerInitials(plan)}
        </span>
        <div className="min-w-0">
          <p className="text-caption leading-none text-ink-subtle">{scenario}</p>
          <h3 className="mt-1 font-sans text-[1.25rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
            {plan}
          </h3>
        </div>
      </header>

      <Callout tone="catch">{caveat}</Callout>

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
    </Card>
  );
}
