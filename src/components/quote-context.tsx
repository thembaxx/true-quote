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
}

interface QuoteContextValue {
  openQuote: (quote: LockedQuote) => void;
}

const QuoteContext = createContext<QuoteContextValue>({ openQuote: () => {} });

export function QuoteProvider({
  onOpen,
  children,
}: {
  onOpen: (quote: LockedQuote) => void;
  children: ReactNode;
}) {
  return <QuoteContext value={{ openQuote: onOpen }}>{children}</QuoteContext>;
}

export function useQuote(): QuoteContextValue {
  return useContext(QuoteContext);
}
