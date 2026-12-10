"use client";

import { priceScopeNote } from "@/lib/price-scope";
import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/** Short-term and life insurance: premium hero; the excess spotlights when carried. */
export function InsuranceCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption={priceScopeNote("insurance").short}
      basis="Indicative monthly premium, before the insurer's risk assessment."
    />
  );
}
