"use client";

import { ArrowUpRight } from "@phosphor-icons/react";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { Button } from "@/components/ui/Button";

/** An inline action that opens the same offer detail drawer as a card. */
export function ActionButton({
  label,
  category,
  productId,
  productName,
  provider,
  monthlyZar,
  finePrintCatch,
  variant = "primary",
}: {
  label: string;
  category: QuoteCategory;
  productId: string;
  productName: string;
  provider: string;
  monthlyZar: number;
  /** Required, so a shortcut can never open the drawer without the material terms. */
  finePrintCatch: string;
  variant?: "primary" | "secondary";
}) {
  const { openOffer } = useOfferDetail();

  return (
    <Button
      variant={variant}
      fullWidth
      icon={<ArrowUpRight aria-hidden className="size-4" />}
      onClick={() =>
        openOffer({
          productId,
          category,
          provider,
          name: productName,
          monthlyZar,
          finePrintCatch,
        })
      }
    >
      {label}
    </Button>
  );
}
