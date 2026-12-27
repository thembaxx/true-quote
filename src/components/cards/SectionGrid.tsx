"use client";

import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  type RefObject,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { ArrowDown } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { AnimatePresence, motion } from "motion/react";
import { DeckCardSkeleton } from "@/components/cards/ResultSkeleton";
import { PlanCompareDrawer } from "@/components/cards/PlanCompareDrawer";
import { useStreaming } from "@/components/streaming-context";
import {
  DeckCompareProvider,
  DeckRegistrationProvider,
  DeckSlotStaggerProvider,
  useDeckRowRegistration,
  type DeckCardRow,
} from "@/components/deck-context";
import { MAX_COMPARE_PLANS } from "@/lib/compare-plans";
import { Segmented } from "@/components/ui/Segmented";
import { summarisePrices } from "@/lib/compare";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { triggerHaptic } from "@/lib/haptics";
import { SPRING_TACTILE, duration, ease, press, spring, staggerFastDelay } from "@/lib/motion";
import { MobileDeckCard, StaggerDeck, useAppReducedMotion } from "@/components/motion/primitives";

import { Tooltip } from "@/components/ui/Tooltip";
import { Select } from "@/components/ui/Select";
import { useCadencePreference } from "@/lib/ui-preferences";
import { useInlineAnswerAbove } from "@/components/inline-answer-context";
import { useIntake } from "@/components/quote-context";
import { dispatchFillIntent } from "@/lib/refine-event";

import {
  compareByDeductibleSort,
  deductibleSortOptions,
  deductibleValueFor,
  deriveDeductibleMeta,
  type DeductibleEntry,
  type DeductibleSort,
} from "@/lib/deductible";

/**
 * Full-width blocks that may sit inside a section but are not deck cards:
 * they must not inflate the phone pagination count or the "Option n of m"
 * position. Unknown element types still count, conservatively.
 */
const NON_DECK_TYPES = new Set(["RefineButton", "CaveatsCard", "ChartCard"]);

function elementTypeOf(child: ReactNode): string | undefined {
  if (!isValidElement(child)) return undefined;
  const props = child.props as Record<string, unknown>;
  const element = props.element as { type?: unknown } | undefined;
  return typeof element?.type === "string" ? element.type : undefined;
}

function providerOf(child: ReactNode): string | undefined {
  if (!isValidElement(child)) return undefined;
  const props = child.props as Record<string, unknown>;
  if (typeof props.provider === "string" && props.provider.trim()) {
    return props.provider.trim();
  }
  const element = props.element as { props?: Record<string, unknown> } | undefined;
  const nestedProvider = element?.props?.provider;
  return typeof nestedProvider === "string" && nestedProvider.trim()
    ? nestedProvider.trim()
    : undefined;
}

/** The card's rank, so the top-ranked card can take the row at grid widths. */
function rankOf(child: ReactNode): number | undefined {
  if (!isValidElement(child)) return undefined;
  const props = child.props as Record<string, unknown>;
  if (typeof props.rank === "number") return props.rank;
  const element = props.element as { props?: Record<string, unknown> } | undefined;
  const nested = element?.props?.rank;
  return typeof nested === "number" ? nested : undefined;
}

function numberPropOf(child: ReactNode, key: string): number | undefined {
  if (!isValidElement(child)) return undefined;
  const props = child.props as Record<string, unknown>;
  if (typeof props[key] === "number" && Number.isFinite(props[key] as number)) {
    return props[key] as number;
  }
  const element = props.element as { props?: Record<string, unknown> } | undefined;
  const nested = element?.props?.[key];
  return typeof nested === "number" && Number.isFinite(nested) ? nested : undefined;
}

/**
 * The section width above which the grid (not the phone swipe deck) owns the
 * cards. Mirrors the `@container (max-width: 40rem)` deck breakpoint and the
 * `@container (min-width: 40.01rem)` grid rules in globals.css, at the 16px
 * root size both are written against. Layout transitions for filtering and
 * reordering run only above it.
 */
const DESKTOP_GRID_MIN_WIDTH_PX = 640;

/**
 * The section width at which the top-ranked card takes the whole row as a
 * record. It matches the short-answer panel's two-column threshold (44rem in
 * globals.css), so the answer above and the card below change shape together.
 */
const RECORD_GRID_MIN_WIDTH_PX = 704;

/**
 * A card's own identity for keying the grid, so a filter or a reorder moves
 * the same DOM node instead of remounting by position. Priced cards carry
 * their productId either directly or nested on the spec element, as with
 * providerOf above; cards without one keep their positional key.
 */
function cardIdentityOf(child: ReactNode): string | undefined {
  if (!isValidElement(child)) return undefined;
  const props = child.props as Record<string, unknown>;
  if (typeof props.productId === "string" && props.productId.trim()) {
    return props.productId.trim();
  }
  const element = props.element as { props?: Record<string, unknown> } | undefined;
  const nestedId = element?.props?.productId;
  return typeof nestedId === "string" && nestedId.trim() ? nestedId.trim() : undefined;
}

/** The intake card is an input, not a comparison panel, so it owns its own frame. */
function isIntakeCard(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  const props = child.props as Record<string, unknown>;
  const element = props.element as { type?: unknown } | undefined;
  return element?.type === "IntakeCard" || Array.isArray(props.fields);
}

// Keep disclosure state local. Re-rendering the cards while this list
// changes height would animate their positions during the jump.
function OfferIndex({
  rows,
  scroller,
}: {
  rows: readonly DeckCardRow[];
  scroller: RefObject<HTMLDivElement | null>;
}) {
  const indexId = useId();
  const [indexOpen, setIndexOpen] = useState(false);
  const destination = useRef<string | null>(null);
  // Resolve after collapse, by product within this turn. Sort and filter can
  // both change positions, and a later turn can quote the same product.
  useLayoutEffect(() => {
    if (indexOpen || destination.current === null) return;
    const target = Array.from(
      scroller.current?.querySelectorAll<HTMLElement>("[data-offer-heading]") ?? [],
    ).find((node) => node.dataset.offerHeading === destination.current);
    destination.current = null;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [indexOpen, scroller]);
  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-1 text-body font-medium text-link hover:underline"
        aria-expanded={indexOpen}
        aria-controls={indexId}
        onClick={() => setIndexOpen(!indexOpen)}
      >
        {rows.every((row) => row.category === "medical") ? "Jump to plan" : "Jump to offer"}
        <CaretDown
          aria-hidden
          className={`size-4 motion-safe:transition-transform duration-short ease-ui ${indexOpen ? "rotate-180" : ""}`}
        />
      </button>
      <ul
        id={indexId}
        hidden={!indexOpen}
        className="basis-full divide-y divide-line border-y border-line"
      >
        {indexOpen &&
          [...rows]
            .sort((a, b) => a.provider.localeCompare(b.provider) || a.name.localeCompare(b.name))
            .map((row) => (
              <li key={row.productId}>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-control px-1 py-2 text-left text-body hover:bg-inset active:bg-inset"
                  onClick={() => {
                    destination.current = row.productId;
                    setIndexOpen(false);
                  }}
                >
                  <span className="wrap-anywhere">
                    <strong className="font-semibold">{row.provider}</strong> {row.name}
                  </span>
                  <ArrowDown aria-hidden className="size-4 shrink-0 text-link" />
                </button>
              </li>
            ))}
      </ul>
    </>
  );
}

/**
 * One section of the answer: a heading over a grid of cards.
 */
export function SectionGrid({
  title,
  subtitle,
  columns,
  children,
}: {
  title: string;
  subtitle?: string;
  columns: number;
  children?: ReactNode;
}) {
  // The renderer may hand the card list over as one fragment; flatten it so the
  // grid sees all five options.
  const { items, slotText } = useMemo(() => {
    const childList = Children.toArray(children).flatMap((child) =>
      isValidElement(child) && child.type === Fragment
        ? Children.toArray((child.props as { children?: ReactNode }).children)
        : [child],
    );
    // A malformed generation can leave spec text (often a JSON fragment) in the
    // slot. Cards own this section, so never paint that text; if a turn produced
    // nothing but text, the catch below owns the state instead of the raw JSON.
    const slotText = childList.filter(
      (child): child is string => typeof child === "string" && child.trim().length > 0,
    );
    // The caveats card does not render in the deck: AssistantReply renders it
    // below the verification pill, so the fine print reads as the receipt's
    // footnote rather than a swipe item beside the sections. The element
    // stays in the spec (the verifier still checks it); only its slot here
    // is dropped, wrapper included, so no empty gap row remains.
    const items = childList.filter(
      (child): child is ReactElement =>
        isValidElement(child) && elementTypeOf(child) !== "CaveatsCard",
    );
    return { items, slotText };
  }, [children]);
  const malformed = slotText.length > 0 && items.length === 0;
  const streaming = useStreaming();
  const heading = title.trim();
  // Model-written titles often contain ages and rand amounts; keep both whole at
  // narrow widths instead of breaking inside "40-year-old" or "R3 500".
  const parenthetical = heading.match(/^(.*?)\s*\((.+)\)$/);
  const headingMain = (parenthetical?.[1] ?? heading).trim();
  const headingMeta = parenthetical?.[2]?.trim() ?? "";
  const keepWhole = (text: string) => keepMoneyTogether(text).replace(/-/g, "\u2011");
  const displayHeading = keepWhole(heading);
  const displayMain = keepWhole(headingMain);
  const displayMeta = keepWhole(headingMeta);
  const scroller = useRef<HTMLDivElement>(null);
  const filterId = useId();
  // The phone pager position without a render per scroll tick: the scroll
  // handler is rAF-throttled and only commits state when the rounded
  // position actually changes. The finger-coupled depth is MobileDeckCard's
  // scroll-linked transform — no CSS-variable writes on the scroll path,
  // since an inherited custom property change recalcs every card subtree.
  const activeRef = useRef(0);
  // Snap offsets measured at layout-change time (measureGridShape), so the
  // scroll path never reads item rects per frame. offsetLeft differences are
  // transform-independent layout positions — the depth scale is visual only.
  const snapCacheRef = useRef<{ offsets: number[]; step: number } | null>(null);
  const scrollFrame = useRef<number | null>(null);
  const glideFrame = useRef<number | null>(null);
  const glidingRef = useRef(false);
  const filterButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const deductibleButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reducedMotion = useAppReducedMotion();
  const [active, setActive] = useState(0);
  // Provider-filter thumb: keyboard activation lands instantly (Segmented pattern).
  const [filterKeyboard, setFilterKeyboard] = useState(false);
  const [deductibleKeyboard, setDeductibleKeyboard] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [maxDeductible, setMaxDeductible] = useState<number | null>(null);
  const [sortOrder, setSortOrder] = useState<DeductibleSort>("default");
  // Wide-grid form, measured from the section itself (the container the CSS
  // breakpoint reads), so layout transitions follow the grid/deck switch
  // exactly rather than approximating it from the viewport.
  const [desktopGrid, setDesktopGrid] = useState(false);
  // Only measured layouts switch inactive deck cards inert; jsdom and the
  // first server paint (width 0) keep every card reachable.
  const [gridReady, setGridReady] = useState(false);
  // The record form (a featured card across the row) and the column count the
  // grid actually has, both read from the rendered grid so the parity maths
  // below follows the CSS instead of guessing it.
  const [recordGrid, setRecordGrid] = useState(false);
  const [gridColumnCount, setGridColumnCount] = useState(1);
  const [baselineRows, setBaselineRows] = useState<DeckCardRow[]>([]);
  // A section that only holds another section is a group, not a panel: it must
  // not draw a second frame around the one its child already draws. Detected
  // from the child elements themselves, so it is right on first render —
  // including when a streaming section arrives nested.
  const wrapsGrid = items.some((child) => elementTypeOf(child) === "SectionGrid");

  // Priced cards register their rows through context (deck-context.tsx), so
  // the phone pagination counts real cards and the section can state the
  // price spread — from React state, not from parsing the rendered DOM.
  // A repeated list arrives as one wrapper whose props hide the cards, but
  // the cards inside it still register here.
  const repeatChild = items.length === 1 && isValidElement(items[0]) ? items[0] : null;
  const repeatSection = Boolean(
    (repeatChild?.props as { element?: { repeat?: unknown } } | undefined)?.element?.repeat,
  );
  const [registeredRows, setRegisteredRows] = useState<DeckCardRow[]>([]);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const compareOpenerRef = useRef<HTMLButtonElement>(null);
  // One remembered cadence for every section and inline answer on this
  // device, instead of each section resetting to monthly on its own.
  const [cadence, setCadence] = useCadencePreference();
  // The short answer above the deck may already carry the price-period toggle.
  const inlineAnswer = useInlineAnswerAbove();
  // Empty/malformed recovery: refill the composer with the person's own ask
  // for this turn so they edit it (raise the budget, change a detail)
  // instead of retyping from an empty box; focus alone when unknown.
  const { refillText } = useIntake();
  const adjustAndAskAgain = () => {
    if (refillText) dispatchFillIntent(refillText);
    else document.getElementById("intent")?.focus();
  };
  const registerCard = useDeckRowRegistration(setRegisteredRows);
  const hasFilterState = selectedProvider !== null || maxDeductible !== null;
  const sourceRows = hasFilterState ? baselineRows : registeredRows;
  const comparePool = useMemo(() => {
    const byId = new Map<string, DeckCardRow>();
    for (const row of baselineRows) byId.set(row.productId, row);
    for (const row of registeredRows) byId.set(row.productId, row);
    return Array.from(byId.values());
  }, [baselineRows, registeredRows]);
  const selectedComparePlans = useMemo(
    () =>
      comparedIds
        .map((id) => comparePool.find((row) => row.productId === id))
        .filter((row): row is DeckCardRow => Boolean(row)),
    [comparedIds, comparePool],
  );
  const toggleCompare = useCallback((productId: string) => {
    setComparedIds((current) => {
      if (current.includes(productId)) return current.filter((id) => id !== productId);
      if (current.length >= MAX_COMPARE_PLANS) return current;
      return [...current, productId];
    });
  }, []);
  const addCompare = useCallback((productId: string) => {
    setComparedIds((current) => {
      if (current.includes(productId) || current.length >= MAX_COMPARE_PLANS) return current;
      return [...current, productId];
    });
  }, []);
  const removeCompare = useCallback((productId: string) => {
    setComparedIds((current) => current.filter((id) => id !== productId));
  }, []);
  const clearCompare = useCallback(() => {
    setComparedIds([]);
  }, []);
  const compareEnabled = !wrapsGrid && comparePool.length >= 2;
  const compareContextValue = useMemo(
    () => ({
      enabled: compareEnabled,
      selectedIds: comparedIds,
      maxCompare: MAX_COMPARE_PLANS,
      atLimit: comparedIds.length >= MAX_COMPARE_PLANS,
      toggleCompare,
    }),
    [compareEnabled, comparedIds, toggleCompare],
  );
  const rowById = useMemo(
    () => new Map(sourceRows.map((row) => [row.productId, row])),
    [sourceRows],
  );

  const entryOf = useCallback(
    (child: ReactNode): DeductibleEntry => {
      const id = cardIdentityOf(child);
      const row = id ? rowById.get(id) : undefined;
      return {
        id,
        excessZar: numberPropOf(child, "excessZar") ?? row?.excessZar,
        admissionCopayZar: numberPropOf(child, "admissionCopayZar") ?? row?.admissionCopayZar,
        monthlyZar:
          numberPropOf(child, "monthlyZar") ??
          numberPropOf(child, "monthlyPremiumZar") ??
          row?.monthlyZar,
      };
    },
    [rowById],
  );

  const providerOptions = useMemo(() => {
    const counts = new Map<string, number>();
    const fromItems = items
      .map(providerOf)
      .filter((provider): provider is string => Boolean(provider));
    if (fromItems.length > 0) {
      for (const name of fromItems) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    } else {
      for (const row of sourceRows) {
        if (row.provider) {
          counts.set(row.provider, (counts.get(row.provider) ?? 0) + 1);
        }
      }
    }
    return Array.from(counts, ([name, count]) => ({ name, count }));
  }, [items, sourceRows]);

  const deckEntries = useMemo(() => {
    const fromItems = items
      .filter((child) => !NON_DECK_TYPES.has(elementTypeOf(child) ?? ""))
      .map(entryOf);
    const hasPublished = fromItems.some(
      (entry) => entry.excessZar !== undefined || entry.admissionCopayZar !== undefined,
    );
    if (hasPublished) return fromItems;
    return sourceRows.map((row) => ({
      id: row.productId,
      excessZar: row.excessZar,
      admissionCopayZar: row.admissionCopayZar,
      monthlyZar: row.monthlyZar,
    }));
  }, [items, entryOf, sourceRows]);

  const deductibleMeta = useMemo(() => deriveDeductibleMeta(deckEntries), [deckEntries]);
  const activeMaxDeductible =
    deductibleMeta &&
    maxDeductible !== null &&
    deductibleMeta.thresholds.some((threshold) => threshold.maxZar === maxDeductible)
      ? maxDeductible
      : null;
  const activeSortOrder: DeductibleSort = deductibleMeta ? sortOrder : "default";

  const activeProvider =
    selectedProvider && providerOptions.some((option) => option.name === selectedProvider)
      ? selectedProvider
      : null;
  const filtersActive = activeProvider !== null || activeMaxDeductible !== null;
  // One tab stop for the whole filter row (roving tabindex, arrows move);
  // it follows the focused pill, defaulting to the chosen provider or "All".
  const [filterFocusIndex, setFilterFocusIndex] = useState<number | null>(null);
  const activeFilterIndex =
    filterFocusIndex ??
    (activeProvider === null
      ? 0
      : Math.max(0, providerOptions.findIndex((option) => option.name === activeProvider) + 1));

  const [deductibleFocusIndex, setDeductibleFocusIndex] = useState<number | null>(null);
  const activeDeductibleIndex =
    deductibleFocusIndex ??
    (activeMaxDeductible === null || !deductibleMeta
      ? 0
      : Math.max(
          0,
          deductibleMeta.thresholds.findIndex((t) => t.maxZar === activeMaxDeductible) + 1,
        ));

  const visibleItems = useMemo(() => {
    const filtered = items.filter((child) => {
      const isDeck = !NON_DECK_TYPES.has(elementTypeOf(child) ?? "");
      if (activeProvider) {
        const provider = providerOf(child);
        if (provider && provider !== activeProvider) return false;
      }
      if (activeMaxDeductible !== null && deductibleMeta && isDeck) {
        const value = deductibleValueFor(entryOf(child), deductibleMeta.kind);
        if (value === undefined || value > activeMaxDeductible) return false;
      }
      return true;
    });
    if (activeSortOrder === "default" || !deductibleMeta) return filtered;
    const deckCards: ReactElement[] = [];
    const extras: ReactElement[] = [];
    for (const child of filtered) {
      if (NON_DECK_TYPES.has(elementTypeOf(child) ?? "")) extras.push(child);
      else deckCards.push(child);
    }
    const sortedDeck = [...deckCards].sort((a, b) =>
      compareByDeductibleSort(entryOf(a), entryOf(b), activeSortOrder, deductibleMeta.kind),
    );
    return [...sortedDeck, ...extras];
  }, [items, activeProvider, activeMaxDeductible, activeSortOrder, deductibleMeta, entryOf]);
  const visibleDeckCount = visibleItems.filter(
    (child) => !NON_DECK_TYPES.has(elementTypeOf(child) ?? ""),
  ).length;
  const filteredEmpty = filtersActive && visibleDeckCount === 0;

  // Stable grid keys: a priced card follows its productId through a filter
  // or a reorder, so Motion can glide the same node to its new slot instead
  // of unmounting it and dealing a fresh copy in. A duplicated identity
  // (the same plan twice in one spec) falls back to the positional key.
  const keyedVisibleItems = useMemo(() => {
    const seen = new Set<string>();
    return visibleItems.map((child, index) => {
      const identity = cardIdentityOf(child);
      if (identity && !seen.has(identity)) {
        seen.add(identity);
        return { child, key: identity };
      }
      return { child, key: child.key ?? index };
    });
  }, [visibleItems]);

  const deckCount = visibleItems.filter(
    (child) => !NON_DECK_TYPES.has(elementTypeOf(child) ?? ""),
  ).length;
  const cardCount =
    repeatSection && registeredRows.length > 0
      ? registeredRows.length
      : deckCount > 0
        ? deckCount
        : visibleItems.length;

  // The annual view is offered only while every registered row publishes a
  // like-for-like annual figure and none is an annual-cost card (whose hero
  // is already annual). Credit rows publish no annual figure, so their
  // sections never offer it (plans/017 item 12).
  const cadenceToggle =
    sourceRows.length >= 2 &&
    sourceRows.every(
      (row) => row.annualFigureZar !== undefined && row.annualTotalZar === undefined,
    );
  const showCadence = cadenceToggle && !inlineAnswer.hasCadence;
  const showingAnnual = cadence === "annual" && cadenceToggle;
  // A medical annual figure also carries expected out-of-pocket care, so the
  // visible definition under the toggle differs by family (below).
  const annualIncludesCare = sourceRows.some((row) => row.category === "medical");

  // The explicit difference across the section. Mixed card types (a monthly
  // premium beside an annual total) produce no summary rather than a wrong one.
  const priceSummary = useMemo(() => {
    if (registeredRows.length < 2) return null;
    const facts = registeredRows.map((row) => {
      const rowCadence: "month" | "year" =
        showingAnnual || row.annualTotalZar !== undefined ? "year" : "month";
      return {
        id: row.productId,
        label: [row.provider, row.name].filter(Boolean).join(" "),
        value: showingAnnual
          ? (row.annualFigureZar ?? row.monthlyZar)
          : (row.annualTotalZar ?? row.monthlyZar),
        cadence: rowCadence,
      };
    });
    const summary = summarisePrices(facts);
    if (!summary) return null;
    const span = summary.max - summary.min;
    return {
      ...summary,
      ticks: facts.map((fact) => ({
        id: fact.id,
        label: fact.label,
        value: fact.value,
        fraction: span > 0 ? (fact.value - summary.min) / span : 0.5,
        cheapest: fact.value === summary.min,
      })),
    };
  }, [registeredRows, showingAnnual]);

  // The card the short answer leads with: the engine's rank 1, or the cheapest
  // row when the spec carries no rank — the same fallback readInlineSummary
  // uses, so the featured card and the panel never name different options.
  const leadId = useMemo(() => {
    if (registeredRows.length < 2) return null;
    const valueOf = (row: DeckCardRow) =>
      showingAnnual
        ? (row.annualFigureZar ?? row.monthlyZar)
        : (row.annualTotalZar ?? row.monthlyZar);
    return registeredRows.reduce((best, row) => (valueOf(row) < valueOf(best) ? row : best))
      .productId;
  }, [registeredRows, showingAnnual]);

  // The top-ranked card is the answer, so at grid widths it takes the whole
  // row (globals.css lays it out as a record) and the rest stay two-up. An
  // odd card left alone in the last row is centred at a card's width instead
  // of stretching. Both follow the measured grid, not the window.
  const featuredIndex =
    recordGrid &&
    gridColumnCount > 1 &&
    keyedVisibleItems.length > 1 &&
    activeSortOrder === "default"
      ? keyedVisibleItems.findIndex(({ child }) => {
          const rank = rankOf(child);
          if (rank !== undefined) return rank === 1;
          const identity = cardIdentityOf(child);
          return identity !== undefined && identity === leadId;
        })
      : -1;
  const remainder = featuredIndex >= 0 ? keyedVisibleItems.length - 1 : keyedVisibleItems.length;
  const loneLastIndex =
    recordGrid && gridColumnCount > 1 && remainder % gridColumnCount === 1
      ? keyedVisibleItems.length - 1
      : -1;

  const deckItems = (el: HTMLElement): HTMLElement[] =>
    Array.from(el.children).filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement && !node.classList.contains("section-grid"),
    );

  const measureSnapOffsets = useCallback((el: HTMLElement, items: HTMLElement[]) => {
    if (items.length === 0) {
      snapCacheRef.current = null;
      return;
    }
    const origin = items[0].offsetLeft;
    const offsets = items.map((item) => Math.max(0, item.offsetLeft - origin));
    const step = offsets.length > 1 ? offsets[1] - offsets[0] : 0;
    snapCacheRef.current = {
      offsets,
      step: step > 16 ? step : Math.max(1, el.clientWidth * 0.86 + 16),
    };
  }, []);

  const measureDeckStep = (el: HTMLElement, items: HTMLElement[]) => {
    const measured =
      items.length > 1
        ? items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left
        : 0;
    const step = measured > 16 ? measured : Math.max(1, el.clientWidth * 0.86 + 16);
    return { hasGeometry: measured > 16, step };
  };

  /**
   * The grid's shape (two-up, three-up, or the phone deck) changes only when
   * the section resizes or the visible cards change, so it is read there and
   * not on every scroll frame: a computed-style read forces a style recalc,
   * and a scroll must stay a position update only.
   */
  const measureGridShape = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // The section is the container the breakpoint reads; the scroller can be
    // narrower than it (a lone card caps at 34rem), so measure the section.
    const sectionWidth = el.closest(".section-grid")?.clientWidth ?? el.clientWidth;
    if (sectionWidth > 0) setGridReady(true);
    setDesktopGrid(sectionWidth > DESKTOP_GRID_MIN_WIDTH_PX);
    setRecordGrid(sectionWidth >= RECORD_GRID_MIN_WIDTH_PX);
    const renderedColumns = getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean);
    setGridColumnCount(renderedColumns.length);
    measureSnapOffsets(el, deckItems(el));
  }, [setDesktopGrid, setGridColumnCount, setRecordGrid, measureSnapOffsets]);

  const syncDeckMetrics = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const items = deckItems(el);
    if (items.length === 0) return;

    // Scroll path reads only scrollLeft (plus the scroller's own scrollWidth
    // for the clamp): snap offsets come from the cache measureGridShape
    // maintains, so paging never forces layout per frame.
    let cache = snapCacheRef.current;
    if (!cache || cache.offsets.length !== items.length) {
      measureSnapOffsets(el, items);
      cache = snapCacheRef.current;
    }
    const scrollLeft = el.scrollLeft;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);

    let nearest = 0;
    // A degenerate cache (zero-layout environments measure every offset as
    // 0) must not drive nearest-index: fall back to the step estimate.
    const cacheUsable =
      cache !== null &&
      cache.offsets.length === items.length &&
      (cache.offsets[cache.offsets.length - 1] ?? 0) > 0;
    if (cacheUsable && cache) {
      let bestDistance = Infinity;
      cache.offsets.forEach((offset, index) => {
        const snapLeft = maxScroll > 0 ? Math.min(maxScroll, offset) : offset;
        const distance = Math.abs(snapLeft - scrollLeft);
        if (distance < bestDistance) {
          bestDistance = distance;
          nearest = index;
        }
      });
    } else {
      nearest = Math.round(scrollLeft / Math.max(1, el.clientWidth * 0.86 + 16));
    }

    if (!glidingRef.current) {
      const clamped = Math.max(0, Math.min(cardCount - 1, nearest));
      if (clamped !== activeRef.current) {
        activeRef.current = clamped;
        setActive(clamped);
      }
    }
  }, [cardCount, measureSnapOffsets]);

  const cancelGlide = useCallback(() => {
    if (glideFrame.current !== null) {
      window.cancelAnimationFrame(glideFrame.current);
      glideFrame.current = null;
    }
    glidingRef.current = false;
    if (scroller.current) {
      scroller.current.style.scrollSnapType = "";
    }
  }, []);

  useEffect(() => {
    // Stacked comparisons have no horizontal snap points or pager.
    if (inlineAnswer.stacked) return;
    measureGridShape();
    syncDeckMetrics();
    const el = scroller.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return () => {
        if (scrollFrame.current !== null) window.cancelAnimationFrame(scrollFrame.current);
        cancelGlide();
      };
    }
    const observer = new ResizeObserver(() => {
      measureGridShape();
      syncDeckMetrics();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (scrollFrame.current !== null) window.cancelAnimationFrame(scrollFrame.current);
      cancelGlide();
    };
  }, [
    inlineAnswer.stacked,
    measureGridShape,
    syncDeckMetrics,
    cancelGlide,
    visibleItems.length,
    activeProvider,
    activeMaxDeductible,
    activeSortOrder,
  ]);

  const resetDeckScroll = () => {
    cancelGlide();
    activeRef.current = 0;
    setActive(0);
    if (!inlineAnswer.stacked && scroller.current) {
      scroller.current.scrollLeft = 0;
    }
  };

  const selectProvider = (next: string | null) => {
    const resolved = next === activeProvider ? null : next;
    if (resolved !== null && !filtersActive) {
      setBaselineRows(registeredRows);
    }
    setSelectedProvider(resolved);
    resetDeckScroll();
  };

  const selectMaxDeductible = (next: number | null) => {
    const resolved = next === activeMaxDeductible ? null : next;
    if (resolved !== null && !filtersActive) {
      setBaselineRows(registeredRows);
    }
    setMaxDeductible(resolved);
    resetDeckScroll();
  };

  const selectSortOrder = (next: string) => {
    setSortOrder(next as DeductibleSort);
    resetDeckScroll();
  };

  const resetAllFilters = () => {
    setSelectedProvider(null);
    setMaxDeductible(null);
    setFilterFocusIndex(0);
    setDeductibleFocusIndex(0);
    resetDeckScroll();
  };

  // Interruptible 200ms ease-in-out-strong glide for the Prev/Next buttons
  // (retargets from the current scrollLeft on rapid re-clicks): suspends CSS
  // snap momentarily so the browser does not fight scrollLeft updates, while
  // touch/wheel cancels it immediately so the thumb wins. Keyboard paging
  // (arrows, Home, End) passes `instant`: a key repeat held down must land
  // card by card with no glide chasing it, so the deck stays glued to the
  // key instead of trailing behind it.
  const scrollToIndex = (rawIndex: number, instant = false) => {
    const el = scroller.current;
    if (!el || cardCount <= 1) return;
    const targetIndex = Math.max(0, Math.min(cardCount - 1, rawIndex));
    const list = deckItems(el);
    const { hasGeometry, step } = measureDeckStep(el, list);
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const cached = snapCacheRef.current;
    const cacheUsable =
      cached !== null &&
      cached.offsets.length === list.length &&
      (cached.offsets[cached.offsets.length - 1] ?? 0) > 0;
    const targetLeft =
      cacheUsable && cached.offsets[targetIndex] !== undefined
        ? Math.min(maxScroll || Infinity, cached.offsets[targetIndex])
        : hasGeometry && list[targetIndex]
          ? Math.min(
              maxScroll || Infinity,
              Math.max(
                0,
                list[targetIndex].getBoundingClientRect().left -
                  list[0].getBoundingClientRect().left,
              ),
            )
          : targetIndex * step;

    const changed = activeRef.current !== targetIndex;
    activeRef.current = targetIndex;
    setActive(targetIndex);
    if (changed) triggerHaptic("tick");
    cancelGlide();

    if (reducedMotion || instant || typeof el.scrollLeft !== "number") {
      el.scrollLeft = targetLeft;
      syncDeckMetrics();
      return;
    }

    const startLeft = el.scrollLeft;
    const delta = targetLeft - startLeft;
    if (Math.abs(delta) < 1) {
      el.scrollLeft = targetLeft;
      syncDeckMetrics();
      return;
    }

    const [p1x, p1y, p2x, p2y] = ease.inOutStrong;
    const sampleBezierY = (t: number) => {
      // Newton-Raphson solve for cubic-bezier x(u) = t, then evaluate y(u).
      let u = t;
      for (let k = 0; k < 5; k++) {
        const mu = 1 - u;
        const x = 3 * mu * mu * u * p1x + 3 * mu * u * u * p2x + u * u * u - t;
        const dx = 3 * mu * mu * p1x + 6 * mu * u * (p2x - p1x) + 3 * u * u * (1 - p2x);
        if (Math.abs(x) < 1e-4 || Math.abs(dx) < 1e-5) break;
        u = Math.max(0, Math.min(1, u - x / dx));
      }
      const mu = 1 - u;
      return 3 * mu * mu * u * p1y + 3 * mu * u * u * p2y + u * u * u;
    };

    glidingRef.current = true;
    el.style.scrollSnapType = "none";
    const startTime = performance.now();
    const totalMs = duration.short * 1000;

    const tick = (now: number) => {
      if (!scroller.current || !glidingRef.current) return;
      const elapsed = Math.min(1, (now - startTime) / totalMs);
      const eased = sampleBezierY(elapsed);
      scroller.current.scrollLeft = startLeft + delta * eased;
      syncDeckMetrics();
      if (elapsed < 1) {
        glideFrame.current = window.requestAnimationFrame(tick);
      } else {
        glideFrame.current = null;
        glidingRef.current = false;
        scroller.current.style.scrollSnapType = "";
        syncDeckMetrics();
      }
    };
    glideFrame.current = window.requestAnimationFrame(tick);
  };

  const scrollDeck = (direction: -1 | 1, instant = false) => {
    scrollToIndex(activeRef.current + direction, instant);
  };

  // A common generation wraps a single card section in a second section, which
  // stacks a descriptive title over a generic one and buries the cards on a
  // phone. A lone nested section is not a second level of meaning, so keep the
  // outer title and let the inner section own the cards and controls.
  const nested = items.length === 1 && slotText.length === 0 ? items[0] : null;
  // A model sometimes wraps the intake in a section. Two headers for one form
  // is noise, so let the intake card speak for itself.
  if (nested && isIntakeCard(nested)) {
    return <>{nested}</>;
  }
  if (nested && isValidElement(nested) && nested.type === SectionGrid) {
    const nestedElement = nested as ReactElement<{ title?: string; subtitle?: string }>;
    const nestedProps = nestedElement.props;
    return cloneElement(nestedElement, {
      title: heading || nestedProps.title || "Comparison",
      subtitle: subtitle ?? nestedProps.subtitle,
    });
  }

  if (malformed) {
    return (
      <div
        role="note"
        className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 rounded-card border border-line bg-shell px-5 py-4"
      >
        <div className="flex w-full flex-col gap-3">
          <p className="text-callout font-medium text-ink">
            This comparison couldn&apos;t be laid out
          </p>
        </div>
        <motion.button
          type="button"
          onClick={adjustAndAskAgain}
          whileTap={press}
          transition={spring.snappy}
          className="mx-1 mb-1 inline-flex min-h-11 items-center rounded-control border border-line-strong bg-shell px-4 text-footnote font-medium text-ink transition-[border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Ask again
        </motion.button>
      </div>
    );
  }

  return (
    <DeckCompareProvider value={compareContextValue}>
      <DeckRegistrationProvider
        registerCard={registerCard}
        rows={sourceRows}
        cadence={showingAnnual ? "annual" : "monthly"}
        layoutTransitions={desktopGrid}
      >
        <section
          aria-label={heading || undefined}
          className={
            wrapsGrid
              ? "section-grid relative flex w-full scroll-mt-4 flex-col gap-3"
              : "section-grid relative flex w-full scroll-mt-4 flex-col gap-3 sm:gap-4"
          }
        >
          {wrapsGrid ? (
            (heading || subtitle) && (
              // A group that only wraps other sections labels the set, it does
              // not title it: an eyebrow above the section headings, so the two
              // never read as one heading repeated at the same weight.
              // Keep meaningful group names visible. A generic wrapper already
              // has an accessible name, so give its space to the first offer.
              <header
                className={
                  displayHeading === "Comparison" && !subtitle && inlineAnswer.stacked
                    ? "sr-only"
                    : displayHeading === "Comparison"
                      ? "hidden flex-col gap-1.5 px-1 sm:flex"
                      : "flex flex-col gap-1.5 px-1"
                }
              >
                {heading && (
                  <h2 className="font-sans text-caption font-medium text-ink-subtle">
                    {displayHeading}
                  </h2>
                )}
                {subtitle && (
                  <p className="hidden max-w-wide text-footnote text-ink-muted sm:block">
                    {subtitle}
                  </p>
                )}
              </header>
            )
          ) : (
            <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1">
              <div className="min-w-0">
                {heading && (
                  <h2
                    data-scroll-title={displayHeading}
                    className="quote-section-title text-balance font-sans text-title-3 font-medium text-ink"
                  >
                    <span className="min-[360px]:hidden">{displayMain || displayHeading}</span>
                    <span className="hidden min-[360px]:inline">{displayHeading}</span>
                  </h2>
                )}
                {displayMeta && (
                  <p
                    className={
                      "mt-1 text-footnote text-ink-muted " +
                      (subtitle ? "hidden max-[359px]:block" : "")
                    }
                  >
                    {displayMeta}
                  </p>
                )}
                {subtitle && (
                  <p className="mt-1.5 max-w-wide text-footnote text-ink-muted">{subtitle}</p>
                )}
              </div>
              {inlineAnswer.stacked && registeredRows.length >= 3 && (
                <OfferIndex rows={registeredRows} scroller={scroller} />
              )}
            </header>
          )}
          {compareEnabled && selectedComparePlans.length > 0 && (
            <motion.div
              role="region"
              aria-label="Selected plans to compare"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: duration.micro, ease: ease.out }}
              className="flex flex-col gap-2.5 rounded-row border border-line bg-shell px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <p className="text-footnote font-medium text-ink-muted tabular-nums">
                  {selectedComparePlans.length} of {MAX_COMPARE_PLANS} selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedComparePlans.map((plan) => (
                    <button
                      key={plan.productId}
                      type="button"
                      aria-label={`Remove ${plan.provider} ${plan.name} from compare tray`}
                      onClick={() => removeCompare(plan.productId)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-control bg-inset px-2.5 text-callout font-medium text-ink transition-colors duration-micro ease-ui motion-safe:active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="max-w-[12rem] truncate">{plan.provider}</span>
                      <X aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={clearCompare}
                  className="inline-flex min-h-11 items-center rounded-control px-3 text-callout font-medium text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Clear
                </button>
                <motion.button
                  ref={compareOpenerRef}
                  type="button"
                  disabled={selectedComparePlans.length < 2}
                  whileTap={reducedMotion ? undefined : press}
                  transition={spring.snappy}
                  onClick={() => setCompareOpen(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-fill px-4 text-callout font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-inset disabled:text-ink-muted"
                >
                  <Scales aria-hidden className="size-4 shrink-0" />
                  {selectedComparePlans.length < 2
                    ? "Pick 1 more"
                    : `Compare ${selectedComparePlans.length} side by side`}
                </motion.button>
              </div>
            </motion.div>
          )}

          {showCadence && (
            <div className="flex flex-col gap-1.5">
              <Tooltip label="Annual is 12 months of premiums. For medical aid it also includes expected out-of-pocket care">
                <div className="px-1">
                  <Segmented
                    label="Price period"
                    value={cadence}
                    onValueChange={setCadence}
                    options={[
                      { value: "monthly", label: "Monthly" },
                      { value: "annual", label: "Annual" },
                    ]}
                  />
                </div>
              </Tooltip>
              {/* The definition the tooltip carries on hover, in the open once
                Annual is showing: touch readers never see the hover text. */}
              {showingAnnual && (
                <p className="px-1 text-caption text-ink-muted">
                  Annual = 12 monthly premiums
                  {annualIncludesCare ? ", plus expected out-of-pocket care for medical aid" : ""}.
                </p>
              )}
            </div>
          )}

          {priceSummary && (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-body text-ink-muted">
                <span className="tabular-nums">{priceSummary.count} priced options from</span>
                <span className="figure text-ink">
                  {priceSummary.allEqual
                    ? formatZar(priceSummary.min)
                    : `${formatZar(priceSummary.min)} – ${formatZar(priceSummary.max)}`}
                </span>
                <span>
                  {priceSummary.cadence === "month" ? "a month" : "a year"}
                  {priceSummary.allEqual ? " each" : ""}
                </span>
              </p>
              <div className="flex flex-col gap-2">
                <div aria-hidden className="relative mx-1.5 my-2 h-1.5 rounded-full bg-accent-soft">
                  {priceSummary.ticks.map((tick) => (
                    <span
                      key={tick.id}
                      title={`${tick.label}: ${formatZar(tick.value)}`}
                      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                        tick.cheapest
                          ? "z-10 size-3.5 bg-accent ring-2 ring-shell"
                          : "size-2 bg-ink-muted"
                      }`}
                      style={{ left: `clamp(4px, ${tick.fraction * 100}%, 100% - 4px)` }}
                    />
                  ))}
                </div>
                {!priceSummary.allEqual && priceSummary.cheapest.length > 0 && (
                  <p className="px-1 text-body text-ink-muted">
                    <span className="font-medium text-ink">Lowest:</span>{" "}
                    {priceSummary.cheapest.join(", ")}
                  </p>
                )}
              </div>
            </>
          )}

          {!wrapsGrid && items.length > 8 && providerOptions.length >= 2 && items.length > 0 && (
            <div
              role="group"
              aria-label="Filter by provider"
              className="filter-row flex flex-wrap items-center gap-2 px-1"
              onPointerDownCapture={() => setFilterKeyboard(false)}
              onKeyDownCapture={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  setFilterKeyboard(true);
                  return;
                }
                const count = providerOptions.length + 1;
                if (count < 2) return;
                const from = filterButtonRefs.current.findIndex(
                  (el) => el === document.activeElement,
                );
                if (from < 0) return;
                let next: number;
                if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                  next = (from + 1) % count;
                } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                  next = (from - 1 + count) % count;
                } else if (event.key === "Home") {
                  next = 0;
                } else if (event.key === "End") {
                  next = count - 1;
                } else {
                  return;
                }
                event.preventDefault();
                setFilterKeyboard(true);
                setFilterFocusIndex(next);
                const target = filterButtonRefs.current[next];
                target?.focus();
                target?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
              }}
            >
              <motion.button
                ref={(el) => {
                  filterButtonRefs.current[0] = el;
                }}
                type="button"
                tabIndex={activeFilterIndex === 0 ? 0 : -1}
                aria-pressed={activeProvider === null}
                onClick={() => {
                  setFilterFocusIndex(0);
                  selectProvider(null);
                }}
                whileTap={reducedMotion ? undefined : press}
                transition={spring.snappy}
                className={
                  "relative inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-caption font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                  (activeProvider === null
                    ? "border-transparent text-canvas"
                    : "border-line/90 bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink")
                }
              >
                {activeProvider === null && (
                  <motion.span
                    layoutId={`provider-filter-${filterId}`}
                    aria-hidden
                    transition={reducedMotion || filterKeyboard ? { duration: 0 } : SPRING_TACTILE}
                    className="absolute inset-0 rounded-full bg-ink"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span>All</span>
                  <span
                    className={
                      "filter-count tabular-nums " +
                      (activeProvider === null ? "text-canvas/80" : "text-ink-subtle")
                    }
                  >
                    {providerOptions.reduce((sum, option) => sum + option.count, 0)}
                  </span>
                </span>
              </motion.button>
              {providerOptions.map((option, index) => {
                const selected = activeProvider === option.name;
                return (
                  <motion.button
                    key={option.name}
                    ref={(el) => {
                      filterButtonRefs.current[index + 1] = el;
                    }}
                    type="button"
                    tabIndex={activeFilterIndex === index + 1 ? 0 : -1}
                    aria-pressed={selected}
                    onClick={() => {
                      setFilterFocusIndex(index + 1);
                      selectProvider(option.name);
                    }}
                    whileTap={reducedMotion ? undefined : press}
                    transition={spring.snappy}
                    className={
                      "relative inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-caption font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                      (selected
                        ? "border-transparent text-canvas"
                        : "border-line/90 bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink")
                    }
                  >
                    {selected && (
                      <motion.span
                        layoutId={`provider-filter-${filterId}`}
                        aria-hidden
                        transition={
                          reducedMotion || filterKeyboard ? { duration: 0 } : SPRING_TACTILE
                        }
                        className="absolute inset-0 rounded-full bg-ink"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span>{option.name}</span>
                      {option.count > 1 && (
                        <span
                          className={
                            "filter-count tabular-nums " +
                            (selected ? "text-canvas/80" : "text-ink-subtle")
                          }
                        >
                          {option.count}
                        </span>
                      )}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {!wrapsGrid && deductibleMeta && items.length > 0 && (
            <div className="flex flex-col gap-2 px-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                {items.length > 8 && (
                  <div
                    role="group"
                    aria-label={deductibleMeta.filterLabel}
                    className="filter-row flex flex-wrap items-center gap-2"
                    onPointerDownCapture={() => setDeductibleKeyboard(false)}
                    onKeyDownCapture={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        setDeductibleKeyboard(true);
                        return;
                      }
                      const count = deductibleMeta.thresholds.length + 1;
                      if (count < 2) return;
                      const from = deductibleButtonRefs.current.findIndex(
                        (el) => el === document.activeElement,
                      );
                      if (from < 0) return;
                      let next: number;
                      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                        next = (from + 1) % count;
                      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                        next = (from - 1 + count) % count;
                      } else if (event.key === "Home") {
                        next = 0;
                      } else if (event.key === "End") {
                        next = count - 1;
                      } else {
                        return;
                      }
                      event.preventDefault();
                      setDeductibleKeyboard(true);
                      setDeductibleFocusIndex(next);
                      const target = deductibleButtonRefs.current[next];
                      target?.focus();
                      target?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
                    }}
                  >
                    <span className="mr-0.5 text-caption font-medium text-ink-muted">
                      Max {deductibleMeta.shortLabel}
                    </span>
                    <motion.button
                      ref={(el) => {
                        deductibleButtonRefs.current[0] = el;
                      }}
                      type="button"
                      tabIndex={activeDeductibleIndex === 0 ? 0 : -1}
                      aria-pressed={activeMaxDeductible === null}
                      onClick={() => {
                        setDeductibleFocusIndex(0);
                        selectMaxDeductible(null);
                      }}
                      whileTap={reducedMotion ? undefined : press}
                      transition={spring.snappy}
                      className={
                        "relative inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-caption font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                        (activeMaxDeductible === null
                          ? "border-transparent text-canvas"
                          : "border-line/90 bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink")
                      }
                    >
                      {activeMaxDeductible === null && (
                        <motion.span
                          layoutId={`deductible-filter-${filterId}`}
                          aria-hidden
                          transition={
                            reducedMotion || deductibleKeyboard ? { duration: 0 } : SPRING_TACTILE
                          }
                          className="absolute inset-0 rounded-full bg-ink"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <span>Any</span>
                      </span>
                    </motion.button>
                    {deductibleMeta.thresholds.map((threshold, index) => {
                      const selected = activeMaxDeductible === threshold.maxZar;
                      return (
                        <motion.button
                          key={threshold.maxZar}
                          aria-label={`${threshold.label}, ${threshold.count} ${threshold.count === 1 ? "option" : "options"}`}
                          ref={(el) => {
                            deductibleButtonRefs.current[index + 1] = el;
                          }}
                          type="button"
                          tabIndex={activeDeductibleIndex === index + 1 ? 0 : -1}
                          aria-pressed={selected}
                          onClick={() => {
                            setDeductibleFocusIndex(index + 1);
                            selectMaxDeductible(threshold.maxZar);
                          }}
                          whileTap={reducedMotion ? undefined : press}
                          transition={spring.snappy}
                          className={
                            "relative inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-caption font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
                            (selected
                              ? "border-transparent text-canvas"
                              : "border-line/90 bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink")
                          }
                        >
                          {selected && (
                            <motion.span
                              layoutId={`deductible-filter-${filterId}`}
                              aria-hidden
                              transition={
                                reducedMotion || deductibleKeyboard
                                  ? { duration: 0 }
                                  : SPRING_TACTILE
                              }
                              className="absolute inset-0 rounded-full bg-ink"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-1.5">
                            <span>{threshold.label}</span>
                            <span
                              className={
                                "filter-count tabular-nums " +
                                (selected ? "text-canvas/80" : "text-ink-subtle")
                              }
                            >
                              {threshold.count}
                            </span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                <Select
                  label="Sort options"
                  className="w-full min-w-0 sm:w-52"
                  value={activeSortOrder}
                  onChange={selectSortOrder}
                  options={deductibleSortOptions(deductibleMeta.kind)}
                />
              </div>

              {deductibleMeta.unpublishedCount > 0 && activeMaxDeductible !== null && (
                <p className="text-caption text-ink-muted">
                  {deductibleMeta.unpublishedCount}{" "}
                  {deductibleMeta.unpublishedCount === 1 ? "option does" : "options do"} not publish
                  a {deductibleMeta.shortLabel} and{" "}
                  {deductibleMeta.unpublishedCount === 1 ? "is" : "are"} excluded by this limit.
                </p>
              )}
            </div>
          )}

          {/* Pop the placeholder out of flow on exit so the first card takes its
          place immediately while the skeleton fades over it. */}
          <AnimatePresence initial={false} mode="popLayout">
            {items.length === 0 && streaming && (
              <motion.div
                key="deck-skeleton"
                aria-hidden
                exit={
                  reducedMotion ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)", scale: 0.992 }
                }
                transition={{ duration: duration.micro, ease: ease.out }}
                className="grid w-full gap-4 md:grid-cols-2"
              >
                {[0, 1].map((index) => (
                  <motion.div
                    key={index}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...spring.gentle, delay: staggerFastDelay(index) }}
                  >
                    {/* Same card as ResultSkeleton, sized to the measured
                      first-card heights (744 mobile deck / 669 md /
                      645 lg / 533 xl featured) — the chrome above it
                      (header, filters, pager) is already rendered. */}
                    <DeckCardSkeleton className="min-h-[744px] md:min-h-[669px] lg:min-h-[645px] xl:min-h-[533px]" />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {items.length === 0 && !streaming ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring.gentle}
              className="flex flex-col gap-3 rounded-card border border-line bg-shell px-5 py-4"
            >
              <div className="flex w-full flex-col items-start gap-3">
                <p className="text-title-3 font-medium text-ink">Nothing matched these details</p>
              </div>
              <motion.button
                type="button"
                onClick={adjustAndAskAgain}
                whileTap={press}
                transition={spring.snappy}
                className="mx-1 mb-1 inline-flex min-h-11 items-center rounded-control border border-line-strong bg-shell px-4 text-footnote font-medium text-ink transition-[border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Adjust and ask again
              </motion.button>
            </motion.div>
          ) : filteredEmpty ? (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring.gentle}
              className="flex flex-col items-start gap-3 rounded-card border border-line bg-shell px-5 py-4"
            >
              <p className="text-body font-medium text-ink">
                No options match
                {activeProvider ? ` ${activeProvider}` : ""}
                {activeProvider && activeMaxDeductible !== null ? " with" : ""}
                {activeMaxDeductible !== null && deductibleMeta
                  ? ` ${deductibleMeta.shortLabel} up to ${activeMaxDeductible === 0 ? "R0" : formatZar(activeMaxDeductible)}`
                  : ""}
                .
              </p>
              <motion.button
                type="button"
                onClick={resetAllFilters}
                whileTap={reducedMotion ? undefined : press}
                transition={spring.snappy}
                className="inline-flex min-h-11 items-center rounded-control border border-line-strong bg-shell px-4 text-footnote font-medium text-ink transition-[border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Reset filters
              </motion.button>
            </motion.div>
          ) : visibleItems.length > 0 ? (
            <>
              {inlineAnswer.stacked && !priceSummary && cardCount > 1 && (
                <p className="text-footnote text-ink-muted">{cardCount} priced options</p>
              )}
              {!inlineAnswer.stacked && cardCount > 1 && (
                <>
                  <div className="hidden items-center justify-center gap-2.5 @max-[40rem]:flex">
                    <Tooltip label="Previous option">
                      <motion.button
                        type="button"
                        onClick={(event) => scrollDeck(-1, event.detail === 0)}
                        disabled={active <= 0}
                        aria-label="Previous option"
                        whileTap={active <= 0 || reducedMotion ? undefined : press}
                        transition={spring.snappy}
                        className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-shell text-ink transition-[color,border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <CaretLeft aria-hidden className="size-4" weight="bold" />
                      </motion.button>
                    </Tooltip>
                    <div aria-hidden className="flex items-center gap-2 px-2 py-2">
                      {cardCount <= 6 && (
                        <span className="flex items-center gap-1.5">
                          {Array.from({ length: cardCount }, (_, index) => {
                            const isCurrent = index === Math.min(active, cardCount - 1);
                            return (
                              <motion.span
                                key={index}
                                initial={false}
                                animate={{
                                  width: isCurrent ? 16 : 6,
                                  opacity: isCurrent ? 1 : 0.35,
                                }}
                                transition={reducedMotion ? { duration: 0 } : spring.snappy}
                                className={`h-1.5 rounded-full ${
                                  isCurrent ? "bg-ink" : "bg-ink-subtle"
                                }`}
                              />
                            );
                          })}
                        </span>
                      )}
                      <span className="inline-flex min-w-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap text-center text-caption font-medium tabular-nums text-ink-muted">
                        <span className="font-medium text-ink">
                          {Math.min(active + 1, cardCount)}
                        </span>
                        <span className="text-ink-subtle">/ {cardCount}</span>
                      </span>
                    </div>
                    <Tooltip label="Next option">
                      <motion.button
                        type="button"
                        onClick={(event) => scrollDeck(1, event.detail === 0)}
                        disabled={active >= cardCount - 1}
                        aria-label="Next option"
                        whileTap={active >= cardCount - 1 || reducedMotion ? undefined : press}
                        transition={spring.snappy}
                        className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-shell text-ink transition-[color,border-color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <CaretRight aria-hidden className="size-4" weight="bold" />
                      </motion.button>
                    </Tooltip>
                  </div>
                  <p className="sr-only" role="status" aria-live="polite">
                    Option {Math.min(active + 1, cardCount)} of {cardCount}
                  </p>
                </>
              )}
              <StaggerDeck
                ref={scroller}
                className="result-grid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                data-columns={columns}
                // A single card has nowhere to scroll, so it is not a tab stop.
                // The deck keeps the focusable group for keyboard scrolling.
                tabIndex={!inlineAnswer.stacked && cardCount > 1 ? 0 : undefined}
                role={cardCount > 1 ? "group" : undefined}
                aria-label={cardCount > 1 ? heading || "Comparison options" : undefined}
                onPointerDown={() => {
                  cancelGlide();
                }}
                onTouchStart={() => {
                  cancelGlide();
                }}
                onWheel={() => {
                  cancelGlide();
                }}
                onKeyDown={(event) => {
                  if (
                    inlineAnswer.stacked ||
                    event.target !== event.currentTarget ||
                    cardCount <= 1
                  )
                    return;
                  if (event.key === "ArrowRight") {
                    event.preventDefault();
                    scrollDeck(1, true);
                  } else if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    scrollDeck(-1, true);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    scrollToIndex(0, true);
                  } else if (event.key === "End") {
                    event.preventDefault();
                    scrollToIndex(cardCount - 1, true);
                  }
                }}
                onScroll={() => {
                  if (inlineAnswer.stacked || scrollFrame.current !== null) return;
                  scrollFrame.current = window.requestAnimationFrame(() => {
                    scrollFrame.current = null;
                    syncDeckMetrics();
                  });
                }}
              >
                {/* popLayout on the wide grid: a filtered-out card leaves the
                  layout at once (its exit fades over its old slot) while the
                  survivors glide into the gap on their layout spring, and a
                  reorder glides every card to its new slot. Below the grid
                  breakpoint cards carry no layout or exit, so the phone deck
                  keeps swapping instantly as before. */}
                <AnimatePresence initial={false} mode="popLayout">
                  {keyedVisibleItems.map(({ child, key }, index) => {
                    // Keep the shared layout owner mounted across breakpoints. Remounting
                    // a card while its detail sheet is open can steal the shared animation.
                    const placement = {
                      "data-featured": index === featuredIndex ? "" : undefined,
                      "data-lone-last": index === loneLastIndex ? "" : undefined,
                      "data-lone-cols":
                        index === loneLastIndex ? String(gridColumnCount) : undefined,
                    };
                    if (inlineAnswer.stacked)
                      return (
                        <DeckSlotStaggerProvider key={key} slotIndex={repeatSection ? null : index}>
                          <div className="min-w-0" {...(desktopGrid ? placement : {})}>
                            {child}
                          </div>
                        </DeckSlotStaggerProvider>
                      );
                    const deckCard = !NON_DECK_TYPES.has(elementTypeOf(child) ?? "");
                    // On the phone deck only the card in view is in the tab
                    // order; the pager and swipe move to the next one, so the
                    // five cards do not add ten hidden stops before the dock.
                    const offscreenDeckCard =
                      gridReady && !desktopGrid && cardCount > 1 && deckCard && index !== active;
                    return (
                      <DeckSlotStaggerProvider key={key} slotIndex={repeatSection ? null : index}>
                        <MobileDeckCard
                          containerRef={scroller}
                          index={index}
                          enabled={!desktopGrid && deckCard}
                          inert={offscreenDeckCard || undefined}
                          className="min-w-0"
                          {...placement}
                        >
                          {child}
                        </MobileDeckCard>
                      </DeckSlotStaggerProvider>
                    );
                  })}
                </AnimatePresence>
              </StaggerDeck>
            </>
          ) : null}
          {compareEnabled && (
            <PlanCompareDrawer
              open={compareOpen}
              onClose={() => setCompareOpen(false)}
              selectedPlans={selectedComparePlans}
              availablePlans={comparePool}
              initialCadence={showingAnnual ? "annual" : "monthly"}
              onRemove={removeCompare}
              onAdd={addCompare}
              onClear={clearCompare}
              returnFocus={() => compareOpenerRef.current}
            />
          )}
        </section>
      </DeckRegistrationProvider>
    </DeckCompareProvider>
  );
}
