"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { QuoteCategory } from "@/components/quote-context";

/** Everything one offer can show in the detail drawer. */
export interface OfferDetail {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch: string;
  highlight?: string;
  rank?: number;
  attributes?: { excessZar?: number; initiationFeeZar?: number; lateJoinerPenaltyZar?: number };
  annualPremiumZar?: number;
  annualShortfallZar?: number;
  annualTotalZar?: number;
  /** The line under the figure: what the price does and does not include. */
  basis?: string;
  /** The rate table this row came from. */
  source?: string;
  /** Extra priced lines the card already carries, such as a monthly premium. */
  rows?: { label: string; value: string }[];
  /** Turn the opening card belongs to; scopes the shared-layout morph to that turn. */
  messageId?: string | null;
  /**
   * Keyboard-activated open (plans/028 modality): the sheet still springs in,
   * but the shared-element morph is suppressed so a keyboard open lands
   * without spatial travel. Wide pointer opens keep the morph.
   */
  instant?: boolean;
  /**
   * False when the opener is not a card surface (the inline ActionButton):
   * there is no card rect to morph from, so the sheet must not borrow one
   * from a same-product card elsewhere in the turn. Phone sheets also opt out.
   */
  sharedMorph?: boolean;
}

interface OfferDetailContextValue {
  offer: OfferDetail | null;
  openOffer: (offer: OfferDetail) => void;
  closeOffer: () => void;
}

const OfferDetailContext = createContext<OfferDetailContextValue>({
  offer: null,
  openOffer: () => {},
  closeOffer: () => {},
});

/**
 * One detail drawer per assistant turn. Cards publish the offer they already
 * render; the drawer reads that same object, so it cannot show a figure the
 * card did not have.
 */
export function OfferDetailProvider({ children }: { children: ReactNode }) {
  const [offer, setOffer] = useState<OfferDetail | null>(null);
  const openOffer = useCallback((next: OfferDetail) => {
    // Small screens use a sliding sheet. A second shared transition scales
    // the full card and all of its type during the slide.
    const phone = window.matchMedia?.("(max-width: 639px)").matches;
    setOffer(phone ? { ...next, sharedMorph: false } : next);
  }, []);
  const closeOffer = useCallback(() => setOffer(null), []);
  const value = useMemo(() => ({ offer, openOffer, closeOffer }), [offer, openOffer, closeOffer]);
  return <OfferDetailContext value={value}>{children}</OfferDetailContext>;
}

export function useOfferDetail(): OfferDetailContextValue {
  return useContext(OfferDetailContext);
}
