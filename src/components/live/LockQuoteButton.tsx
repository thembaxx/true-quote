"use client";

import { Lock } from "@phosphor-icons/react/dist/csr/Lock";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { Button } from "@/components/ui/Button";
import { useQuote, type QuoteCategory } from "@/components/quote-context";

/** Opens the Lock Quote sheet for a product the user picked in the live list. */
export function LockQuoteButton({
  productId,
  category,
  provider,
  name,
  monthlyZar,
  inputs,
  liveKind,
  finePrintCatch,
  riskLabel,
  riskZar,
  turnId,
  disabled = false,
  label = "Shortlist this quote",
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  /** The slider values behind this figure, so the server can re-derive it. */
  inputs: Record<string, unknown>;
  /** Which credit engine the inputs belong to; absent means personal loan. */
  liveKind?: "personal-loan" | "credit-card" | "credit-card-limit" | "home-loan";
  /** The visible material terms, carried into the PDF schedule. */
  finePrintCatch?: string;
  riskLabel?: string;
  riskZar?: number;
  turnId?: string | null;
  disabled?: boolean;
  label?: string;
}) {
  const { openQuote, openingProductId } = useQuote();
  const opening = openingProductId === productId;

  return (
    <Button
      variant="outline"
      size="sm"
      loading={opening}
      disabled={disabled || opening}
      icon={
        disabled ? (
          <WarningCircle className="size-4" weight="fill" aria-hidden />
        ) : (
          <Lock className="size-4" aria-hidden />
        )
      }
      onClick={() =>
        void openQuote(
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
          { kind: "live", category, ...(liveKind ? { liveKind } : {}), inputs, turnId },
        )
      }
      aria-label={
        disabled
          ? "Unverified, cannot shortlist"
          : opening
            ? "Checking against the rate table"
            : label
      }
    >
      {disabled ? "Unverified, cannot shortlist" : opening ? "Checking…" : label}
    </Button>
  );
}
