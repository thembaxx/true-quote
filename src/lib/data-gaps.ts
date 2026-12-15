import { rateCardFor } from "./rate-history";

export interface DataGap {
  label: string;
  detail: string;
}

/**
 * What the rate tables cannot confirm for a product, stated plainly with the
 * next step that can still be taken. Absent data is a known gap, never a
 * blank row or an invented value.
 */
export function knownGaps(productId: string, category: string): DataGap[] {
  const source = rateCardFor(productId);
  const row = source?.meta as unknown as
    | { waitingPeriodNote?: string; dayToDayNote?: string }
    | undefined;
  if (category === "medical") {
    const gaps: DataGap[] = [
      {
        label: "Hospital network membership",
        detail:
          "The rate tables do not list which hospitals or networks this plan uses. Ask the scheme to confirm your hospital before you choose.",
      },
    ];
    if (!row?.waitingPeriodNote) {
      gaps.push({
        label: "Waiting periods",
        detail:
          "The rate row does not state waiting periods. Ask the scheme how waiting periods apply to your household.",
      });
    }
    if (!row?.dayToDayNote) {
      gaps.push({
        label: "Day-to-day limits",
        detail:
          "The rate row does not state day-to-day limits. Check the scheme's benefit guide for limits not shown here.",
      });
    }
    gaps.push({
      label: "Individual underwriting",
      detail:
        "Only the scheme can confirm your cover. It may apply underwriting or waiting periods based on your health history.",
    });
    return gaps;
  }
  if (category === "insurance") {
    return [
      {
        label: "Final premium",
        detail:
          "Indicative rates are not a quote. Underwriting, excess choices and your risk profile can change the price. Ask the insurer for a written quote.",
      },
      {
        label: "Policy wording",
        detail:
          "The table holds the listed terms only. Read the policy wording for exclusions and claim conditions before you choose.",
      },
    ];
  }
  return [
    {
      label: "Final rate",
      detail:
        "Indicative rates are not an offer. An affordability assessment and your credit profile can change the rate or term. Ask the lender for a written offer.",
    },
    {
      label: "Fees and terms",
      detail:
        "The table holds the listed fees only. The lender's agreement carries the full terms and any charges not shown here.",
    },
  ];
}
