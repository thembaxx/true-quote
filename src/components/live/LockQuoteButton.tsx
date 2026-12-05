"use client";

import { Lock, WarningCircle } from "@phosphor-icons/react";
import { PressButton } from "@/components/ui/PressButton";
import { useQuote, type QuoteCategory } from "@/components/quote-context";

/** Opens the Lock Quote sheet for a product the user picked in the live list. */
export function LockQuoteButton({
  productId,
  category,
  provider,
  name,
  monthlyZar,
  inputs,
  finePrintCatch,
  riskLabel,
  riskZar,
  turnId,
  disabled = false,
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  /** The slider values behind this figure, so the server can re-derive it. */
  inputs: Record<string, unknown>;
  /** The visible material terms, carried into the PDF schedule. */
  finePrintCatch?: string;
  riskLabel?: string;
  riskZar?: number;
  turnId?: string | null;
  disabled?: boolean;
}) {
  const { openQuote } = useQuote();

  return (
    <PressButton
      variant="outline"
      disabled={disabled}
      onClick={() =>
        openQuote(
          {
            productId,
            category,
            provider,
            name,
            monthlyZar,
            finePrintCatch,
            inputs,
            riskLabel,
            riskZar,
          },
          { kind: "live", category, inputs, turnId },
        )
      }
    >
      {disabled ? (
        <WarningCircle className="size-4" weight="fill" aria-hidden />
      ) : (
        <Lock className="size-4" aria-hidden />
      )}
      {disabled ? "Unverified, cannot lock" : "Lock this quote"}
    </PressButton>
  );
}
