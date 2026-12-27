import { Fragment } from "react";
import { keepMoneyTogether } from "@/lib/keep-money";

/** Rand amounts inside catch prose, kept whole first (see keep-money). */
const AMOUNT = /(R\d(?:[\d\u00A0,.]*\d)?)/g;
/** A hyphenated word (co-payment, non-network) stays on one line, as step B does for labels. */
const HYPHENATED = /(\S+-\S+)/g;

/**
 * Catch prose with its rand amounts set heavier (plans/017 item 3). The
 * words are the dataset's own, byte for byte after `keepMoneyTogether`;
 * breaks between sentences help the eye land on the
 * excess or co-payment before the sentence around it.
 */
export function CatchText({ text, separate = false }: { text: string; separate?: boolean }) {
  // Only separate complete sentences, preserving spaces, decimals and source text.
  if (separate) {
    return text.split(/(?<=\. )(?=[A-Z])/).map((sentence, index) => (
      <span key={index} className="block mt-2 first:mt-0">
        <CatchRuns text={sentence} />
      </span>
    ));
  }
  return <CatchRuns text={text} />;
}

function CatchRuns({ text }: { text: string }) {
  const joined = keepMoneyTogether(text);
  const parts = joined.split(AMOUNT);
  if (parts.length === 1) return <Hyphenated text={joined} />;
  return (
    <>
      {parts.map((part, index) =>
        /^R\d/.test(part) ? (
          <span key={index} className="figure font-semibold text-ink">
            {part}
          </span>
        ) : (
          <Fragment key={index}>
            <Hyphenated text={part} />
          </Fragment>
        ),
      )}
    </>
  );
}

/** Splits prose at hyphenated words so each one wraps as a unit, never at its hyphen. */
function Hyphenated({ text }: { text: string }) {
  return (
    <>
      {text.split(HYPHENATED).map((part, index) =>
        index % 2 === 1 ? (
          <span key={index} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
