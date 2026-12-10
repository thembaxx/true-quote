"use client";

import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/**
 * Home loan: monthly total hero, then the total cost of credit spotlight.
 * Registration and transfer costs stay named, never folded into the figure.
 */
export function HomeLoanCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption="Instalment plus account fee"
      basis="Instalment plus account fee, before an affordability assessment. Registration and transfer costs are not included."
    />
  );
}
