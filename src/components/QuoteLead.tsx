import type { ReactNode } from "react";
import { CatchBlock } from "./cards/CardExtras";
import { ProviderTile } from "./ui/ProviderMark";
import { formatZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";

/** The same reading order for a selected offer and the initial ranked answer. */
export function QuoteLead({
  offer,
  heading,
  children,
}: {
  offer: InlineOffer;
  heading?: string;
  children?: ReactNode;
}) {
  const { provider, name, finePrintCatch, attributes } = offer;
  const excess = attributes?.excessZar;
  const fee = attributes?.initiationFeeZar;
  const included = (charge: RegExp, value: number) =>
    finePrintCatch.match(charge)?.[1]?.replace(/\s/g, "") === formatZar(value).replace(/\s/g, "");

  return (
    <>
      <header className="quote-heading">
        <ProviderTile name={provider} size="md" />
        <div className="min-w-0">
          <h2 aria-label={heading} className="break-words text-provider font-semibold text-ink">
            {provider}
          </h2>
          <p className="break-words text-callout text-ink-muted">{name}</p>
        </div>
        {children}
      </header>
      <div className="quote-conditions rounded-input bg-catch-soft/60 px-3 py-2.5">
        <CatchBlock
          key={offer.productId}
          variant="inline"
          text={finePrintCatch}
          provider={provider}
          name={name}
        />
        {excess !== undefined && !included(/excess(?: of)? (R[\d\s]+(?:\.\d+)?)/i, excess) && (
          <p className="mt-1 font-semibold text-catch">{formatZar(excess)} excess per claim</p>
        )}
        {fee !== undefined &&
          fee > 0 &&
          !included(/initiation fee(?: of)? (R[\d\s]+(?:\.\d+)?)/i, fee) && (
            <p className="mt-1 flex flex-wrap justify-between gap-x-2 text-callout font-medium text-catch">
              Once-off initiation fee <strong className="tabular-nums">{formatZar(fee)}</strong>
            </p>
          )}
      </div>
    </>
  );
}
