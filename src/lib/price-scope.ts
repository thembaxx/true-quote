/**
 * What a comparison price does and does not include, in one sentence per
 * category. The short line sits on a card; the detail sits in the offer sheet.
 *
 * These are scope statements, never figures. A number belongs in a rate-table
 * row and is checked by the grounding pass; this file must not grow one.
 */

export type PriceScopeCategory = "medical" | "insurance" | "credit";

export interface PriceScope {
  /** Six words or fewer, for the card under the figure. */
  short: string;
  /** One plain sentence, for the offer sheet. */
  detail: string;
}

const SCOPE: Record<PriceScopeCategory, PriceScope> = {
  medical: {
    short: "Excludes day-to-day costs",
    detail:
      "The premium is the scheme's monthly contribution. Visits, medicine and procedures outside the plan's cover are paid separately.",
  },
  insurance: {
    short: "Excludes the excess",
    detail: "A claim may carry an excess. The premium is not the whole cost of an incident.",
  },
  credit: {
    // One sentence for every credit kind, true for each: personal-loan instalments carry
    // the service fee before insurance, home-loan instalments carry the monthly fee, and a
    // card's monthly figure is its account fee. Once-off charges differ by kind, so the
    // sentence names them generically rather than claiming fees a kind does not charge.
    short: "Once-off fees separate",
    detail:
      "The monthly amount shown is the instalment or the account fee. Once-off charges such as an initiation or registration fee, where they apply, are not in the monthly amount.",
  },
};

export function priceScopeNote(category: PriceScopeCategory): PriceScope {
  return SCOPE[category];
}
