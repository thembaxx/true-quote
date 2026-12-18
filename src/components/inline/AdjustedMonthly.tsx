import { formatZar } from "@/lib/engine/money";

export function AdjustedMonthly({ original, adjusted }: { original: number; adjusted: number }) {
  return (
    <>
      <div className="flex flex-wrap justify-between gap-x-2 text-ink-muted">
        <dt>Original monthly</dt>
        <dd>{formatZar(original)}</dd>
      </div>
      <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
        <dt>Adjusted monthly</dt>
        <dd>{formatZar(adjusted)}</dd>
      </div>
    </>
  );
}
