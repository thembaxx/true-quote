"use client";

import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/**
 * Settling a balance owed: the fixed payment heroes, and the cost to
 * settle spotlights when the row carries a total cost and settle months.
 */
export function CreditCardPayoffCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption="Fixed payment you set"
      basis="The fixed amount paid every month until the balance settles, before an affordability assessment."
    />
  );
}
