"use client";

import { Lock } from "@phosphor-icons/react";
import { PressButton } from "@/components/ui/PressButton";
import { useQuote, type QuoteCategory } from "@/components/quote-context";

/** Opens the Lock Quote sheet for a product the user picked in the live list. */
export function LockQuoteButton({
  productId,
  category,
  provider,
  name,
  monthlyZar,
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
}) {
  const { openQuote } = useQuote();

  return (
    <PressButton
      variant="outline"
      onClick={() => openQuote({ productId, category, provider, name, monthlyZar })}
    >
      <Lock className="size-4" aria-hidden />
      Lock this quote
    </PressButton>
  );
}
