"use client";

import { Lock, WarningCircle } from "@phosphor-icons/react";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { PressButton } from "@/components/ui/PressButton";

export function ActionButton({
  label,
  category,
  productId,
  productName,
  provider,
  monthlyZar,
  variant = "primary",
}: {
  label: string;
  category: QuoteCategory;
  productId: string;
  productName: string;
  provider: string;
  monthlyZar: number;
  variant?: "primary" | "secondary";
}) {
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(productId);
  const turnId = useTurnId();

  return (
    <PressButton
      variant={variant}
      disabled={blocked}
      onClick={() =>
        openQuote(
          { productId, category, provider, name: productName, monthlyZar },
          turnId ? { kind: "turn", turnId } : undefined,
        )
      }
    >
      {blocked ? (
        <WarningCircle aria-hidden className="size-4" weight="fill" />
      ) : (
        <Lock aria-hidden className="size-4" />
      )}
      {blocked ? "Unverified, cannot lock" : label}
    </PressButton>
  );
}
