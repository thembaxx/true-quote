import { ArrowBendUpLeft, ChatCircleText, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { splitCatch } from "@/lib/catch-preview";
import { priceScopeNote } from "@/lib/price-scope";
import type { LockedQuote } from "./quote-context";
import { CatchText } from "./ui/CatchText";
import { Figure } from "./ui/Figure";
import { ProviderTile } from "./ui/ProviderMark";

/** Keep the selected offer recognisable as the user moves from details to review. */
export function OfferSummary({
  quote,
  rank,
  tileLayoutId,
  ask,
  riskField,
}: {
  quote: LockedQuote;
  rank?: number;
  tileLayoutId?: string;
  riskField?: string;
  ask?: (field: string, value: string) => void;
}) {
  const { provider, name, category, finePrintCatch, monthlyZar, riskLabel, riskZar } = quote;
  const monthly = formatZar(monthlyZar);
  const { lead, rest } = splitCatch(finePrintCatch ?? "");
  return (
    <div className="flex min-w-0 flex-col gap-3" data-offer-summary="">
      <header className="quote-heading">
        <ProviderTile name={provider} size="md" layoutId={tileLayoutId} />
        <div className="min-w-0 wrap-anywhere">
          <h2 className="text-provider font-semibold text-ink">{provider}</h2>
          <p className="text-callout text-ink-muted">{name}</p>
        </div>
        {rank != null && rank > 0 && (
          <span className="text-footnote font-medium tabular-nums text-ink-muted">Rank {rank}</span>
        )}
      </header>
      <div className="quote-conditions rounded-input bg-catch-soft/60 px-3 py-3 text-catch">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h3 className="flex items-center gap-1.5 text-callout font-semibold">
            <WarningCircle aria-hidden className="size-3.5" weight="fill" />
            The catch
          </h3>
          {ask && finePrintCatch && (
            <button
              type="button"
              className="-my-2.5 inline-flex min-h-11 items-center gap-1.5 text-callout font-medium text-verify"
              onClick={() => ask("the catch", finePrintCatch)}
            >
              <ChatCircleText aria-hidden className="size-5" />
              Ask<span className="sr-only"> about this catch</span>
            </button>
          )}
        </div>
        <p className="mt-1.5 text-pretty text-callout text-ink">
          {lead ? (
            <CatchText text={lead} />
          ) : (
            "Conditions unavailable. Check the full terms with the provider."
          )}
        </p>
        {rest && (
          <p className="mt-2 text-pretty text-callout text-ink">
            <CatchText text={rest} />
          </p>
        )}
        {riskLabel && riskZar !== undefined && riskZar > 0 && (
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 border-t border-catch/15 pt-2 text-callout">
            <span>{riskLabel}</span>
            {ask && riskField ? (
              <button
                type="button"
                className="-my-2 inline-flex min-h-11 items-center gap-1.5 font-semibold tabular-nums"
                aria-label={"Ask about " + riskField + " " + formatZar(riskZar)}
                onClick={() => ask(riskField, formatZar(riskZar))}
              >
                {formatZar(riskZar)} <ArrowBendUpLeft aria-hidden className="size-4" />
              </button>
            ) : (
              <strong className="font-semibold tabular-nums">{formatZar(riskZar)}</strong>
            )}
          </div>
        )}
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <Figure value={monthly} size="figure" />
            <span className="text-callout text-ink-muted">/ month</span>
          </div>
          {ask && (
            <button
              type="button"
              aria-label="Ask about the monthly cost"
              onClick={() => ask("monthly cost", monthly)}
              className="inline-flex min-h-11 items-center gap-1.5 text-callout font-medium text-verify"
            >
              <ChatCircleText aria-hidden className="size-5" /> Ask
            </button>
          )}
        </div>
        <p className="mt-1 text-footnote text-ink-muted">
          Indicative · {priceScopeNote(category).short}
        </p>
      </div>
    </div>
  );
}
