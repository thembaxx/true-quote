"use client";

import { Lock } from "@phosphor-icons/react";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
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

  return (
    <PressButton
      variant={variant}
      onClick={() =>
        openQuote({ productId, category, provider, name: productName, monthlyZar })
      }
    >
      <Lock aria-hidden className="size-4" />
      {label}
    </PressButton>
  );
}
