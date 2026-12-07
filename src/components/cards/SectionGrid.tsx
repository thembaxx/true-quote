"use client";

import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton } from "@/components/ui/Skeleton";
import { useStreaming } from "@/components/streaming-context";
import { keepMoneyTogether } from "@/lib/keep-money";
import { ease, spring } from "@/lib/motion";
import { ComparisonTable, type TableItem } from "./ComparisonTable";

type View = "cards" | "table";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The renderer wraps each catalog child, so the card props can sit one level in. */
function readCardProps(child: ReactNode): Record<string, unknown> | null {
  if (!isValidElement(child)) return null;
  const props = child.props as Record<string, unknown>;
  const candidate =
    typeof props.productId === "string"
      ? props
      : ((props.element as { props?: Record<string, unknown> } | undefined)?.props ?? null);
  return candidate && typeof candidate.productId === "string" ? candidate : null;
}

/** The intake card is an input, not a comparison panel, so it owns its own frame. */
function isIntakeCard(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  const props = child.props as Record<string, unknown>;
  const element = props.element as { type?: unknown } | undefined;
  return element?.type === "IntakeCard" || Array.isArray(props.fields);
}

function readTableItem(child: ReactNode): TableItem | null {
  const props = readCardProps(child);
  if (!props) return null;
  // Annual cards publish a monthly premium and an annual total; a standard
  // product card publishes only the monthly figure. The table can read both
  // without inventing a number.
  const monthlyZar =
    typeof props.monthlyZar === "number"
      ? props.monthlyZar
      : typeof props.monthlyPremiumZar === "number"
        ? props.monthlyPremiumZar
        : null;
  if (typeof props.productId !== "string" || monthlyZar === null) return null;
  if (typeof props.finePrintCatch !== "string") return null;
  return {
    productId: props.productId,
    category: props.category as TableItem["category"],
    provider: String(props.provider),
    name: String(props.name),
    monthlyZar,
    finePrintCatch: props.finePrintCatch,
    rank: typeof props.rank === "number" ? props.rank : undefined,
    annualTotalZar: typeof props.annualTotalZar === "number" ? props.annualTotalZar : undefined,
  };
}

/**
 * One section of the answer. The header can switch to a real table, derived
 * from the same card props, so scanning never means a second source of truth.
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
  // table view and the per-card grid see the same five options.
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
  const items = childList.filter((child) => isValidElement(child));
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
  const [view, setView] = useState<View>("cards");
  const scroller = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  // A section that only holds another section is a group, not a panel: it must
  // not draw a second frame around the one its child already draws.
  const [wrapsGrid, setWrapsGrid] = useState(false);
  useIsomorphicLayoutEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const update = () => setWrapsGrid(Boolean(node.querySelector(".section-grid")));
    update();
    const observer = new MutationObserver(update);
    observer.observe(node, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const tableItems = items.map(readTableItem);
  const tableReady = items.length >= 2 && tableItems.every((item): item is TableItem => item !== null);

  // A repeated list arrives as one wrapper, so its card props are not visible to
  // this component. The cards publish the same row data they render, and the
  // observer below collects it so the table view is not limited to direct specs.
  const repeatChild = items.length === 1 && isValidElement(items[0]) ? items[0] : null;
  const repeatSection = Boolean(
    (repeatChild?.props as { element?: { repeat?: unknown } } | undefined)?.element?.repeat,
  );
  const [domRows, setDomRows] = useState<TableItem[]>([]);
  useIsomorphicLayoutEffect(() => {
    if (!repeatSection) return;
    const node = scroller.current;
    if (!node) return;
    const readRows = () => {
      // A section can wrap another section. Only the innermost grid owns the
      // table control; deriving a second one at the outer level would duplicate
      // the same rows and the same toggle.
      if (node.querySelector(".section-grid")) {
        setDomRows((previous) => (previous.length === 0 ? previous : []));
        return;
      }
      const rows: TableItem[] = [];
      node.querySelectorAll<HTMLElement>("[data-card-row]").forEach((card) => {
        try {
          const row = JSON.parse(card.dataset.cardRow ?? "") as TableItem;
          if (
            typeof row?.productId === "string" &&
            typeof row.monthlyZar === "number" &&
            typeof row.finePrintCatch === "string"
          ) {
            rows.push(row);
          }
        } catch {
          // A malformed preview row is simply not offered in the table.
        }
      });
      setDomRows((previous) => {
        const before = previous.map((row) => `${row.productId}:${row.monthlyZar}:${row.finePrintCatch}`).join("|");
        const after = rows.map((row) => `${row.productId}:${row.monthlyZar}:${row.finePrintCatch}`).join("|");
        return before === after ? previous : rows;
      });
    };
    readRows();
    const observer = new MutationObserver(readRows);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-card-row"],
    });
    return () => observer.disconnect();
  }, [repeatSection, view]);
  // A repeated list arrives as one wrapper; the real card count lives in the DOM.
  // Both the phone pagination dots and the live position use the published cards,
  // not the wrapper, so five options still read as five.
  const cardCount = repeatSection ? domRows.length : items.length;
  const table = tableReady ? (tableItems as TableItem[]) : domRows.length >= 2 ? domRows : null;
  const showTable = view === "table" && table !== null;

  // A common generation wraps a single card section in a second section, which
  // stacks a descriptive title over a generic one and buries the cards on a
  // phone. A lone nested section is not a second level of meaning, so keep the
  // outer title and let the inner section own the cards, table and controls.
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
        className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 rounded-card border border-dashed border-line-strong bg-muted/40 p-5"
      >
        <p className="text-callout font-semibold text-ink">This comparison couldn&apos;t be laid out</p>
        <p className="max-w-[52ch] text-body leading-relaxed text-ink-muted">
          The desk received a list it could not read, so nothing here is treated as a quote. Ask again
          below and it will be rebuilt from the rate tables.
        </p>
        <button
          type="button"
          onClick={() => document.getElementById("intent")?.focus()}
          className="inline-flex min-h-11 items-center rounded-control border border-edge bg-surface px-4 text-footnote font-semibold text-ink shadow-rest transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Ask again
        </button>
      </div>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label={heading || undefined}
      className={
        wrapsGrid
          ? "section-grid flex w-full scroll-mt-24 flex-col gap-3"
          : "section-grid flex w-full scroll-mt-24 flex-col gap-5"
      }
    >
      {wrapsGrid ? (
        (heading || subtitle) && (
          <header className="hidden flex-col gap-1 sm:flex">
            {heading && (
              <h2 className="text-balance font-sans text-[1.625rem] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
                {displayHeading}
              </h2>
            )}
            {subtitle && (
              <p className="max-w-[62ch] text-footnote leading-relaxed text-ink-muted">
                {subtitle}
              </p>
            )}
          </header>
        )
      ) : (
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line pb-4 sm:items-end sm:gap-x-6">
          <p className="col-start-1 row-start-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            The comparison
          </p>
          <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-3 sm:row-span-2 sm:self-end">
            {cardCount > 0 && (
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle sm:inline">
                {cardCount} shown
              </span>
            )}
            {table && (
              <Segmented<View>
                value={view}
                onValueChange={setView}
                label={`View ${heading || "comparison"}`}
                options={[
                  { value: "cards", label: "Cards" },
                  { value: "table", label: "Table" },
                ]}
              />
            )}
          </div>
          <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-1">
            {heading && (
              <h2 className="text-balance font-sans text-[1.375rem] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                <span className="min-[360px]:hidden">{displayMain || displayHeading}</span>
                <span className="hidden min-[360px]:inline">{displayHeading}</span>
              </h2>
            )}
            {displayMeta && (
              <p
                className={
                  "mt-1 text-caption leading-relaxed text-ink-muted " +
                  (subtitle ? "hidden max-[359px]:block" : "")
                }
              >
                {displayMeta}
              </p>
            )}
            {subtitle && (
              <p className="mt-1.5 max-w-[62ch] text-footnote leading-relaxed text-ink-muted">
                {subtitle}
              </p>
            )}
          </div>
        </header>
      )}

      {items.length === 0 && streaming ? (
        <div aria-hidden className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((index) => (
            <Card key={index} className="flex min-h-[260px] flex-col gap-4 p-5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-5 w-3/5" />
              <Skeleton className="h-9 w-2/5" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
              <Skeleton className="mt-auto h-14 w-full rounded-input" />
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.35, ease: ease.out }}
          className="flex flex-col items-start gap-3 rounded-card border border-dashed border-line-strong bg-muted/40 p-5"
        >
          <span aria-hidden className="grid size-10 place-items-center rounded-control bg-accent-soft text-accent">
            <MagnifyingGlass className="size-5" weight="duotone" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-title-3 font-semibold text-ink">Nothing matched in this range</p>
            <p className="max-w-[44ch] text-body text-ink-muted">
              Widen the budget or ask again below and the options fill in. Nothing sits behind a paywall.
            </p>
          </div>
          <button
            type="button"
            onClick={() => document.getElementById("intent")?.focus()}
            className="inline-flex min-h-11 items-center rounded-control border border-edge bg-surface px-4 text-footnote font-semibold text-ink shadow-rest transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Widen the budget
          </button>
        </motion.div>
      ) : (
        <>
          {/* Keep the cards mounted in table view: their published row data is
              the source the table reads while the what-if controls change it. */}
          <motion.div
            ref={scroller}
            initial={false}
            animate={showTable ? { opacity: 0 } : { opacity: 1 }}
            transition={{ duration: 0.18, ease: ease.out }}
            className="result-grid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            style={showTable ? { display: "none" } : undefined}
            data-columns={columns}
            // A single card has nowhere to scroll, so it is not a tab stop.
            // The deck keeps the focusable group for keyboard scrolling.
            tabIndex={cardCount > 1 ? 0 : undefined}
            role={cardCount > 1 ? "group" : undefined}
            aria-label={cardCount > 1 ? heading || "Comparison options" : undefined}
            onScroll={(event) => {
              const el = event.currentTarget;
              const step = el.clientWidth * 0.86 + 16;
              setActive(Math.max(0, Math.min(cardCount - 1, Math.round(el.scrollLeft / step))));
            }}
          >
            {items}
          </motion.div>
          {!showTable && cardCount > 1 && (
            <>
              <div aria-hidden className="hidden items-center justify-center gap-1.5 max-[40rem]:flex">
                {Array.from({ length: cardCount }, (_, index) => (
                  <motion.span
                    key={index}
                    animate={{ opacity: index === active ? 1 : 0.35, scaleX: index === active ? 1.8 : 1 }}
                    transition={spring.snappy}
                    className="h-1.5 w-1.5 rounded-full bg-ink"
                  />
                ))}
              </div>
              <p className="sr-only" role="status" aria-live="polite">
                Option {Math.min(active + 1, cardCount)} of {cardCount}
              </p>
            </>
          )}
          {showTable && table && <ComparisonTable items={table} />}
        </>
      )}
    </section>
  );
}
