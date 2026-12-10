"use client";

import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/** Personal loan: monthly total hero; breakdown bar when instalment parts are carried. */
export function PersonalLoanCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption="Includes fees and credit life"
      basis="Instalment, fees and credit life, before an affordability assessment."
    />
  );
}
