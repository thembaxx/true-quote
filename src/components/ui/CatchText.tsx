import { Fragment } from "react";
import { keepMoneyTogether } from "@/lib/keep-money";

/** Rand amounts inside catch prose, kept whole first (see keep-money). */
const AMOUNT = /(R\d(?:[\d\u00A0,.]*\d)?)/g;

/**
 * Catch prose with its rand amounts set heavier (plans/017 item 3). The
 * words are the dataset's own, byte for byte after `keepMoneyTogether`;
 * only the weight of the amount runs changes, so the eye lands on the
 * excess or co-payment before the sentence around it.
 */
export function CatchText({ text }: { text: string }) {
  const joined = keepMoneyTogether(text);
  const parts = joined.split(AMOUNT);
  if (parts.length === 1) return <>{joined}</>;
  return (
    <>
      {parts.map((part, index) =>
        /^R\d/.test(part) ? (
          <span key={index} className="figure font-semibold text-ink">
            {part}
          </span>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
