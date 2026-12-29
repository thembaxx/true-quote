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
  const copay = attributes?.admissionCopayZar;
  const fee = attributes?.initiationFeeZar;
  const included = (charge: RegExp, value: number) =>
    finePrintCatch.match(charge)?.[1]?.replace(/\s/g, "") === formatZar(value).replace(/\s/g, "");
  const showExcess =
    excess !== undefined && !included(/excess(?: of)? (R[\d\s]+(?:\.\d+)?)/i, excess);
  const showCopay =
    copay !== undefined &&
    !included(/co-?payment(?: of)? (R[\d\s]+(?:\.\d+)?)/i, copay) &&
    !included(/admission:?\s*(R[\d\s]+(?:\.\d+)?) co-?payment/i, copay);
  const showFee =
    fee !== undefined && fee > 0 && !included(/initiation fee(?: of)? (R[\d\s]+(?:\.\d+)?)/i, fee);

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
      <div className="quote-conditions rounded-control bg-catch-soft px-4 py-3.5">
        <CatchBlock
          key={offer.productId}
          variant="inline"
          text={finePrintCatch}
          provider={provider}
          name={name}
        />
        {(showExcess || showFee || showCopay) && (
          <dl className="mt-2.5 grid gap-1 border-t border-line/55 pt-2.5 text-callout">
            {showCopay && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="text-ink-muted">Hospital admission co-payment</dt>
                <dd className="figure font-semibold text-catch">{formatZar(copay)}</dd>
              </div>
            )}
            {showExcess && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="text-ink-muted">
                  {offer.productId === "ackermans-phone"
                    ? "First damage excess after day 90"
                    : "Excess per claim"}
                </dt>
                <dd className="figure font-semibold text-catch">{formatZar(excess)}</dd>
              </div>
            )}
            {showFee && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="text-ink-muted">Once-off initiation fee</dt>
                <dd className="figure font-semibold text-catch">{formatZar(fee)}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </>
  );
}
