import { formatZar, toZar } from "@/lib/engine/money";
import type { GpScenarioChange } from "@/lib/gp-comparison";
import { keepMoneyTogether } from "@/lib/keep-money";

function visits(count: number) {
  return `${count} ${count === 1 ? "visit" : "visits"}`;
}

/**
 * Immediate feedback for a local GP assumption edit. The reader gets the
 * recorded/starting and current amounts for the same pair without opening an
 * audit sheet or remembering a previous screen. Nothing here recalculates a
 * premium or infers other care; those are outside this narrow engine view.
 */
export function GpChangeSummary({
  change,
  recorded = false,
}: {
  change: GpScenarioChange | null;
  recorded?: boolean;
}) {
  if (!change) return null;
  return (
    <section
      aria-label="What changed"
      className="space-y-2 border-y border-line py-3"
      data-gp-change
    >
      <h4 className="text-body">
        GP visits: {visits(change.beforeVisits)} → {visits(change.afterVisits)}
        <span className="sr-only">. What changed.</span>
      </h4>
      <p className="text-callout text-ink-muted">
        Against {recorded ? "the recorded comparison" : "the starting GP count"}. Annual premiums
        stay unchanged. Other care and benefit limits stay excluded.
      </p>
      <dl className="divide-y divide-line">
        {change.rows.map((row) => (
          <div className="space-y-1 py-2 last:pb-0" key={row.productId}>
            <dt className="font-semibold wrap-anywhere text-ink">{row.label}</dt>
            <dd className="text-callout text-ink-muted">
              Your GP share: {keepMoneyTogether(formatZar(row.beforeCareZar))} →{" "}
              {keepMoneyTogether(formatZar(row.afterCareZar))}
            </dd>
            <dd className="text-callout tabular-nums text-ink">
              Premiums + GP visits a year: {keepMoneyTogether(formatZar(row.beforeTotalZar))} →{" "}
              {keepMoneyTogether(formatZar(row.afterTotalZar))}
              {row.deltaCents === 0 ? (
                <>, unchanged</>
              ) : (
                <>
                  , {row.deltaCents < 0 ? "down" : "up"}{" "}
                  {keepMoneyTogether(formatZar(toZar(Math.abs(row.deltaCents))))}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
