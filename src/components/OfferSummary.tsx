import { ArrowBendUpLeft } from "@phosphor-icons/react/dist/csr/ArrowBendUpLeft";
import { ChatCircleText } from "@phosphor-icons/react/dist/csr/ChatCircleText";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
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
    <div className="flex min-w-0 flex-col gap-5" data-offer-summary="">
      <header className="quote-heading">
        <ProviderTile name={provider} size="md" layoutId={tileLayoutId} />
        <div className="min-w-0 wrap-anywhere">
          <h2 className="quote-provider text-ink">{provider}</h2>
          <p className="text-body text-ink-muted">{name}</p>
        </div>
        {rank != null && rank > 0 && (
          <span className="quote-rank text-callout font-medium tabular-nums text-ink-subtle">
            Rank {rank}
          </span>
        )}
      </header>
      <div className="quote-conditions rounded-card-sm bg-catch-soft/65 px-4 py-4 text-catch dark:bg-catch-soft/75">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h3 className="flex items-center gap-1.5 text-body font-semibold">
            <WarningCircle aria-hidden className="size-4" weight="fill" />
            The catch
          </h3>
          {ask && finePrintCatch && (
            <button
              type="button"
              className="-my-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-callout font-medium text-ink-muted transition-colors hover:text-ink"
              onClick={() => ask("the catch", finePrintCatch)}
            >
              <ChatCircleText aria-hidden className="size-4.5" />
              Ask<span className="sr-only"> about this catch</span>
            </button>
          )}
        </div>
        <p className="mt-2 text-pretty text-body text-ink">
          {lead ? (
            <CatchText text={lead} />
          ) : (
            "Conditions are not listed here. Check the full terms with the provider before deciding."
          )}
        </p>
        {rest && (
          <p className="mt-2 text-pretty text-body text-ink">
            <CatchText text={rest} />
          </p>
        )}
        {riskLabel && riskZar !== undefined && riskZar > 0 && (
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-2 border-t border-catch/15 pt-3 text-body">
            <span>{riskLabel}</span>
            {ask && riskField ? (
              <button
                type="button"
                className="-my-2 inline-flex min-h-11 items-center gap-1.5 font-semibold tabular-nums text-ink"
                aria-label={"Ask about " + riskField + " " + formatZar(riskZar)}
                onClick={() => ask(riskField, formatZar(riskZar))}
              >
                {formatZar(riskZar)}{" "}
                <ArrowBendUpLeft aria-hidden className="size-4 text-ink-muted" />
              </button>
            ) : (
              <strong className="font-semibold tabular-nums text-ink">{formatZar(riskZar)}</strong>
            )}
          </div>
        )}
      </div>
      <div className="quote-price pt-1">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <Figure value={monthly} size="figure" />
            <span className="text-body text-ink-muted">/ month</span>
          </div>
          {ask && (
            <button
              type="button"
              aria-label="Ask about the monthly cost"
              onClick={() => ask("monthly cost", monthly)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-callout font-medium text-ink-muted transition-colors hover:bg-inset hover:text-ink"
            >
              <ChatCircleText aria-hidden className="size-4.5" /> Ask
            </button>
          )}
        </div>
        <p className="mt-1.5 text-footnote text-ink-subtle">
          Indicative, {priceScopeNote(category).short}
        </p>
      </div>
    </div>
  );
}
