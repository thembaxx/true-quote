"use client";

import { OfferCardShell, type OfferCardProps } from "@/components/cards/OfferCardShell";

/**
 * Opening a card at a wanted limit: the account fee heroes, and the limit
 * range bar marks the wanted limit when the row carries its range.
 */
export function CreditCardLimitCard(props: OfferCardProps) {
  return (
    <OfferCardShell
      card={props}
      heroCaption="Card account fee a month"
      basis="Account fee a month, before interest on amounts you spend. The limit offered depends on an affordability and credit assessment."
    />
  );
}
