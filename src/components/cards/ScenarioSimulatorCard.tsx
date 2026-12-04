import { formatZar } from "@/lib/engine/money";
import { FinePrintCallout } from "./FinePrintCallout";

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-ink-subtle">{label}</dt>
      <dd className={`text-lg font-semibold tabular-nums ${tone}`}>{formatZar(value)}</dd>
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
    <article className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <header>
        <p className="text-sm font-medium text-ink-subtle">{scenario}</p>
        <h3 className="text-base font-semibold text-ink">{plan}</h3>
      </header>
      <dl className="grid grid-cols-3 gap-2">
        <Figure label="Typical cost" value={typicalCostZar} tone="text-ink" />
        <Figure label="Scheme pays" value={medicalAidPaysZar} tone="text-accent" />
        <Figure label="You pay" value={outOfPocketZar} tone="text-warn" />
      </dl>
      <FinePrintCallout text={caveat} />
    </article>
  );
}
