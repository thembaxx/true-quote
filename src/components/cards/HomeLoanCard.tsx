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
      basis="Prime scenario with monthly fees. Total repayment includes upfront initiation. Registration, transfer and insurance are extra."
    />
  );
}
