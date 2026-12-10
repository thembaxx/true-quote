"use client";

import { priceScopeNote } from "@/lib/price-scope";
import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/** Medical aid: premium hero; cover-share bars appear when the row carries them. */
export function MedicalAidCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption={priceScopeNote("medical").short}
      basis="Indicative monthly premium, before the scheme's rules and waiting periods."
    />
  );
}
