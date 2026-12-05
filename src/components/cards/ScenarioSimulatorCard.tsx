import { formatZar } from "@/lib/engine/money";
import { FinePrintCallout } from "./FinePrintCallout";

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-meta text-ink-subtle">{label}</dt>
      <dd className={`figure text-[1.05rem] ${tone}`}>{formatZar(value)}</dd>
    </div>
  );
}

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
  return (
    <article className="flex flex-col gap-4 rounded-[1.35rem] border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(22_21_15/0.04)]">
      <header>
        <p className="text-control font-medium text-ink-subtle">{scenario}</p>
        <h3 className="mt-0.5 text-title font-semibold text-ink">{plan}</h3>
      </header>
      <dl className="grid grid-cols-3 gap-3">
        <Figure label="Benchmark cost" value={typicalCostZar} tone="text-ink" />
        <Figure label="Scheme pays" value={medicalAidPaysZar} tone="text-accent" />
        <Figure label="Your share" value={outOfPocketZar} tone="text-warn" />
      </dl>
      <FinePrintCallout text={caveat} />
    </article>
  );
}
