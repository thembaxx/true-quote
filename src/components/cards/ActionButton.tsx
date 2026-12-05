"use client";

import { ArrowUpRight } from "@phosphor-icons/react";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { Button } from "@/components/ui/Button";

/** An inline call to action that opens the same lock sheet as a product card. */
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
    <Button
      variant={variant}
      fullWidth
      disabled={blocked}
      icon={<ArrowUpRight aria-hidden className="size-4" />}
      onClick={() =>
        openQuote(
          { productId, category, provider, name: productName, monthlyZar },
          turnId ? { kind: "turn", turnId } : undefined,
        )
      }
    >
      {blocked ? "The rate table does not back this quote" : label}
    </Button>
  );
}
