"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { deckDelay } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";

/**
 * The registration channel between a priced card and the SectionGrid that
 * owns it. Cards publish their row (product, price, catch) and the section
 * derives the phone pagination count and the price-spread summary from
 * what actually rendered — structurally, through React, instead of reading
 * a JSON payload back out of the DOM with a MutationObserver.
 */
export interface DeckCardRow {
  productId: string;
  /** Product family, so the section can phrase the annual definition (a medical annual figure includes expected out-of-pocket care; other families do not). */
  category: QuoteCategory;
  monthlyZar: number;
  finePrintCatch: string;
  provider: string;
  name: string;
  annualTotalZar?: number;
  /** Like-for-like annual figure for the monthly/annual view toggle (plans/017 item 12). */
  annualFigureZar?: number;
  /** Published per-claim excess (insurance) for deductible filtering and sorting. */
  excessZar?: number;
  /** Published hospital admission co-payment (medical aid) for deductible filtering and sorting. */
  admissionCopayZar?: number;
  tier?: string;
  annualPremiumZar?: number;
  annualZar?: number;
  totalCostZar?: number;
  annualRatePct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  initiationFeeZar?: number;
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  totalRepayableZar?: number;
  monthsToSettle?: number;
  monthlyFeeZar?: number;
  minLimitZar?: number;
  maxLimitZar?: number;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
}

/** Which cadence a deck is showing. Cards fall back to monthly without an annual figure. */
export type DeckCadence = "monthly" | "annual";

interface DeckContextValue {
  registerCard: (row: DeckCardRow) => () => void;
  cadence: DeckCadence;
  /**
   * True while the owning section is in its wide (grid) form, above the
   * phone-deck breakpoint. Cards enable layout and exit motion only then:
   * the swipe deck below the breakpoint swaps cards instantly instead.
   */
  layoutTransitions: boolean;
}

const DeckContext = createContext<DeckContextValue | null>(null);
const DeckRowsContext = createContext<readonly DeckCardRow[]>([]);
const DeckSlotStaggerContext = createContext<number | null>(null);

export interface DeckCompareContextValue {
  enabled: boolean;
  selectedIds: readonly string[];
  maxCompare: number;
  atLimit: boolean;
  toggleCompare: (productId: string) => void;
}

const DEFAULT_COMPARE_VALUE: DeckCompareContextValue = {
  enabled: false,
  selectedIds: [],
  maxCompare: 4,
  atLimit: false,
  toggleCompare: () => {},
};

const DeckCompareContext = createContext<DeckCompareContextValue>(DEFAULT_COMPARE_VALUE);

export function DeckCompareProvider({
  value,
  children,
}: {
  value: DeckCompareContextValue;
  children: ReactNode;
}) {
  return <DeckCompareContext value={value}>{children}</DeckCompareContext>;
}

/** Selection state for the side-by-side comparison drawer inside a SectionGrid. */
export function useDeckCompare(): DeckCompareContextValue {
  return useContext(DeckCompareContext);
}

export function DeckRegistrationProvider({
  registerCard,
  rows = [],
  cadence = "monthly",
  layoutTransitions = false,
  children,
}: {
  registerCard: (row: DeckCardRow) => () => void;
  rows?: readonly DeckCardRow[];
  cadence?: DeckCadence;
  layoutTransitions?: boolean;
  children: ReactNode;
}) {
  const value = useMemo<DeckContextValue>(
    () => ({ registerCard, cadence, layoutTransitions }),
    [registerCard, cadence, layoutTransitions],
  );
  return (
    <DeckContext value={value}>
      <DeckRowsContext value={rows}>{children}</DeckRowsContext>
    </DeckContext>
  );
}

/** Sibling card rows published to the nearest SectionGrid. Empty outside a section. */
export function useDeckRows(): readonly DeckCardRow[] {
  return useContext(DeckRowsContext);
}

/** Supplies the visual slot index inside SectionGrid so cards stagger cleanly during streaming and filtering. */
export function DeckSlotStaggerProvider({
  slotIndex,
  children,
}: {
  slotIndex: number | null;
  children: ReactNode;
}) {
  return <DeckSlotStaggerContext value={slotIndex}>{children}</DeckSlotStaggerContext>;
}

/** Stagger delay in seconds for a comparison card, honoring reduced motion. */
export function useDeckEntranceDelay(fallbackRank?: number): number {
  const reduce = useAppReducedMotion();
  const slotIndex = useContext(DeckSlotStaggerContext);
  if (reduce) return 0;
  if (slotIndex !== null) return deckDelay(slotIndex);
  return deckDelay((fallbackRank ?? 1) - 1);
}

/**
 * Whether the owning section is wide enough to run layout transitions when
 * filtering or reordering its cards. False outside a section and in the
 * phone deck, where cards swap without layout motion.
 */
export function useDeckLayoutTransitions(): boolean {
  const context = useContext(DeckContext);
  return context?.layoutTransitions ?? false;
}

/** The cadence the owning section is showing; monthly outside a section. */
export function useDeckCadence(): DeckCadence {
  const context = useContext(DeckContext);
  return context?.cadence ?? "monthly";
}

/**
 * Publishes one card's row to the nearest section while it is mounted.
 * Outside a section (an offer card rendered standalone) this is a no-op.
 * The row object is re-registered whenever a displayed field changes, so
 * the section's summary never reads a stale price.
 */
export function useDeckRegistration(row: DeckCardRow): void {
  const context = useContext(DeckContext);
  const serialized = JSON.stringify(row);
  useEffect(() => {
    if (!context) return;
    return context.registerCard(JSON.parse(serialized) as DeckCardRow);
  }, [context, serialized]);
}

/** Stable registration callback factory for SectionGrid's row state. */
export function useDeckRowRegistration(
  setRows: React.Dispatch<React.SetStateAction<DeckCardRow[]>>,
): (row: DeckCardRow) => () => void {
  return useCallback(
    (row: DeckCardRow) => {
      setRows((previous) => {
        const index = previous.findIndex((entry) => entry.productId === row.productId);
        if (index === -1) return [...previous, row];
        if (JSON.stringify(previous[index]) === JSON.stringify(row)) return previous;
        const next = [...previous];
        next[index] = row;
        return next;
      });
      return () => setRows((previous) => previous.filter((entry) => entry !== row));
    },
    [setRows],
  );
}
