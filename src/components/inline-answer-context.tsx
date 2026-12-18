"use client";

import { createContext, useContext } from "react";

export interface InlineAnswerAbove {
  /** The short answer above the deck already carries the price-period toggle. */
  hasCadence: boolean;
  stacked: boolean;
}

const InlineAnswerContext = createContext<InlineAnswerAbove>({ hasCadence: false, stacked: false });

export const InlineAnswerProvider = InlineAnswerContext.Provider;

export function useInlineAnswerAbove(): InlineAnswerAbove {
  return useContext(InlineAnswerContext);
}
