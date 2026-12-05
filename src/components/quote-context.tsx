"use client";

import { createContext, useContext, type ReactNode } from "react";

export type QuoteCategory = "medical" | "insurance" | "credit";

/** Product snapshot taken from a tool result when the user locks a quote. */
export interface LockedQuote {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  /** Issued by the decision endpoint; the sheet needs it to confirm the decision. */
  decisionId?: string;
  /** The visible material terms, carried into the PDF schedule. */
  finePrintCatch?: string;
  /** The live-panel inputs behind the figure, for the schedule's basis table. */
  inputs?: Record<string, unknown>;
  /** The other half of the live balance, when the source figure has one. */
  riskLabel?: string;
  riskZar?: number;
}

/**
 * Where the evidence for a lock comes from: the finished turn that showed the card, or
 * the live panel inputs, which the server re-derives from the same rate tables.
 */
export type LockEvidence =
  | { kind: "turn"; turnId: string }
  | { kind: "live"; category: QuoteCategory; inputs: Record<string, unknown>; turnId?: string | null };

interface QuoteContextValue {
  openQuote: (quote: LockedQuote, evidence?: LockEvidence) => void;
}

const QuoteContext = createContext<QuoteContextValue>({ openQuote: () => {} });

export function QuoteProvider({
  onOpen,
  children,
}: {
  onOpen: (quote: LockedQuote, evidence?: LockEvidence) => void;
  children: ReactNode;
}) {
  return <QuoteContext value={{ openQuote: onOpen }}>{children}</QuoteContext>;
}

export function useQuote(): QuoteContextValue {
  return useContext(QuoteContext);
}
