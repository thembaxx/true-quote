"use client";

import { useRef } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { useIntake, type QuoteCategory } from "@/components/quote-context";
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
  // The turn this action belongs to, so the offer it publishes carries the
  // same messageId a card in the turn would. This button is not a card
  // surface, so it also marks the offer sharedMorph false: the detail sheet
  // must not borrow a same-product card's rect from elsewhere in the turn.
  const { messageId } = useIntake();
  // Input modality for this tap (plans/028): keyboard opens land instant.
  const keyboardModality = useRef(false);

  return (
    <Button
      variant={variant}
      fullWidth
      className={
        variant === "primary"
          ? "h-12 rounded-full !bg-[#0A3361] !text-white shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)] hover:!bg-[#0A3361]/90"
          : undefined
      }
      icon={<ArrowUpRight aria-hidden className="size-4" />}
      onPointerDownCapture={() => {
        keyboardModality.current = false;
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Enter" || event.key === " ") keyboardModality.current = true;
      }}
      onClick={() =>
        openOffer({
          productId,
          category,
          provider,
          name: productName,
          monthlyZar,
          finePrintCatch,
          messageId,
          sharedMorph: false,
          ...(keyboardModality.current ? { instant: true } : {}),
        })
      }
    >
      {label}
    </Button>
  );
}
