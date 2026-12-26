"use client";

import { SlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { useState } from "react";
import { Select } from "@/components/ui/Select";
import type { AttributeDiff } from "@/lib/compare";
import type { CompareOptionView } from "@/lib/compare-attributes";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Tooltip } from "@/components/ui/Tooltip";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { useDifferencesOnlyPreference } from "@/lib/ui-preferences";
import { ProviderTile } from "@/components/ui/ProviderMark";
import {
  buildChargeRows,
  buildComparableOptions,
  compareViews,
  type ChargeRow,
} from "@/lib/compare-attributes";
import { formatZar } from "@/lib/engine/money";
import {
  EASE_EDITORIAL,
  SPRING_TACTILE,
  STAGGER_FAST,
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  duration,
  press,
  spring,
} from "@/lib/motion";
import type { Category } from "@/lib/verify/grounding";

function formatValue(key: string, format: string, value: string | number | null): string {
  if (value === null) return "Not published";
  if (key === "ratePerMille") return `R${value}`;
  if (format === "money") return formatZar(Number(value));
  if (key.endsWith("Pct")) return `${value}%`;
  return String(value);
}

function formatDelta(key: string, format: string, value: number, baseline: number): string | null {
  const diff = value - baseline;
  if (diff === 0) return null;
  if (key === "ratePerMille") return `${diff > 0 ? "+" : ""}R${diff}`;
  if (format === "money") return `${diff > 0 ? "+" : "-"}${formatZar(Math.abs(diff))}`;
  if (key.endsWith("Pct")) return `${diff > 0 ? "+" : ""}${diff}%`;
  return `${diff > 0 ? "+" : ""}${diff}`;
}

export function TermComparison({
  rows,
  views,
}: {
  rows: AttributeDiff[];
  views: CompareOptionView[];
}) {
  const reduce = useAppReducedMotion();
  const [selected, select] = useState("");
  const row =
    rows.find((item) => item.key === selected) ?? rows.find((item) => item.regulated) ?? rows[0];
  if (!row) return null;

  const amounts = Object.values(row.values).filter((v): v is number => typeof v === "number");
  const peak = Math.max(0, ...amounts);
  const floor = amounts.length > 0 ? Math.min(...amounts) : 0;
  const isCoverPct = row.key.endsWith("CoverPct");
  const scale = isCoverPct ? Math.max(100, peak) : peak;
  const plot = amounts.length >= 2 && scale > 0 && amounts.every((v) => v >= 0);
  const hasSpread = amounts.length >= 2 && peak > floor;
  const quickRows = rows.slice(0, 4);
  const barTransition = reduce ? { duration: 0 } : SPRING_TACTILE;

  return (
    <section
      aria-label="Compare one term"
      className="grid min-w-0 gap-3 border-y border-line py-4 text-body wrap-anywhere"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-ink">Compare one term</span>
        {rows.length > 1 ? (
          <Select
            label="Term to compare"
            className="w-full min-w-0 max-w-full sm:w-72 [&_button>span]:whitespace-normal"
            value={row.key}
            onChange={select}
            options={rows.map(({ key, label }) => ({ value: key, label }))}
          />
        ) : (
          <span>{row.label}</span>
        )}
      </div>

      {quickRows.length > 1 && (
        <div
          role="group"
          aria-label="Quick term picks"
          className="filter-row flex flex-wrap gap-1.5"
        >
          {quickRows.map((item) => {
            const active = item.key === row.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => select(item.key)}
                className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-3 text-caption font-medium transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active
                    ? "border-transparent bg-ink text-canvas"
                    : "border-line/90 bg-shell text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      <ul className="grid gap-3.5" aria-live="polite" aria-atomic="true">
        {views.map((view) => {
          const value = row.values[view.id] ?? null;
          const isNumeric = typeof value === "number";
          const isBest = hasSpread && isNumeric && (isCoverPct ? value === peak : value === floor);
          const deltaLabel =
            hasSpread && isNumeric
              ? formatDelta(row.key, row.format, value, isCoverPct ? peak : floor)
              : null;
          return (
            <li key={view.id} className="flex items-start gap-3">
              <ProviderTile name={view.provider} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <div className="min-w-0 text-ink-muted">
                    <span className="font-medium text-ink">{view.provider}</span>, {view.name}
                  </div>
                  <div className="flex items-baseline gap-2">
                    {isBest && (
                      <span className="text-micro font-medium text-verify">
                        {isCoverPct ? "Highest" : "Lowest"}
                      </span>
                    )}
                    {!isBest && deltaLabel && (
                      <span className="text-micro tabular-nums text-ink-subtle">{deltaLabel}</span>
                    )}
                    <span className="figure font-medium tabular-nums text-ink">
                      <span className="sr-only">{row.label} </span>
                      {formatValue(row.key, row.format, value)}
                    </span>
                  </div>
                </div>
                {plot && isNumeric && (
                  <div
                    aria-hidden
                    className="mt-2 h-2 overflow-hidden rounded-full bg-inset ring-1 ring-inset ring-line/45"
                  >
                    <motion.div
                      className={`h-full w-full origin-left rounded-full ${
                        isBest ? "bg-verify" : "bg-ink"
                      }`}
                      initial={false}
                      animate={{ scaleX: Math.min(Math.max(value / scale, 0), 1) }}
                      transition={barTransition}
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Deductibles and co-payments side-by-side: one column per option, one row
 * per charge, each figure read from the same rate row the card above used.
 * A charge the row does not publish reads "Not published" and never R0, and
 * the lowest published figure in a row is marked so the reader can see the
 * spread without doing arithmetic.
 *
 * The columns arrive on the deck's 55ms stagger with a scale and fade, so a
 * new comparison settles as one deck rather than popping in at once.
 */
export function ChargeComparison({
  rows,
  views,
  entranceDelay = 0,
}: {
  rows: ChargeRow[];
  views: CompareOptionView[];
  entranceDelay?: number;
}) {
  const reduce = useAppReducedMotion();
  if (rows.length === 0) return null;

  // A bar only compares when at least two options publish the charge within
  // the same row; a lone figure has nothing to sit beside.
  const scales = new Map(
    rows.map((row) => {
      const amounts = Object.values(row.values).filter(
        (value): value is number => typeof value === "number",
      );
      return [row.key, amounts.length >= 2 ? Math.max(0, ...amounts) : 0];
    }),
  );

  return (
    <section
      aria-label="Deductibles and co-payments compared side-by-side"
      data-deductible-comparison=""
      className="grid min-w-0 gap-2.5 border-y border-line py-4"
    >
      <h4 className="text-callout font-medium text-ink">Deductibles and co-payments</h4>
      <ul className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
        {rows.map((row, rowIndex) => {
          const delay = reduce ? 0 : entranceDelay + rowIndex * STAGGER_FAST;
          return (
            <motion.li
              key={row.key}
              data-charge-row=""
              data-entrance-delay={delay}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 6 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              transition={{
                ...SPRING_TACTILE,
                delay,
                opacity: {
                  duration: reduce ? duration.micro : duration.short,
                  ease: EASE_EDITORIAL,
                  delay,
                },
              }}
              className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line/60 bg-inset/55 p-2.5"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 text-caption font-medium text-ink wrap-anywhere">
                  {row.label}
                </span>
              </div>
              <dl className="grid min-w-0 grid-cols-1 gap-2">
                {views.map((view) => {
                  const value = row.values[view.id] ?? null;
                  const peak = scales.get(row.key) ?? 0;
                  const amounts = Object.values(row.values).filter(
                    (item): item is number => typeof item === "number",
                  );
                  const isLowest =
                    typeof value === "number" &&
                    amounts.length > 1 &&
                    peak > Math.min(...amounts) &&
                    value === Math.min(...amounts);
                  return (
                    <div
                      key={view.id}
                      className="grid min-w-0 grid-cols-1 gap-y-0.5 border-t border-line/45 pt-2 first:border-0 first:pt-0 sm:block"
                    >
                      <dt className="text-caption text-ink-muted wrap-anywhere">{view.provider}</dt>
                      <dd className="flex items-baseline justify-start gap-1.5 sm:mt-0.5 sm:justify-between">
                        <span
                          className={
                            value === null
                              ? "text-caption text-ink-subtle"
                              : "figure text-callout text-ink"
                          }
                        >
                          {value === null ? "Not published" : formatZar(value)}
                        </span>
                        {isLowest && (
                          <span className="text-micro font-medium text-verify">Lowest</span>
                        )}
                      </dd>
                      {typeof value === "number" && peak > 0 && (
                        <div
                          aria-hidden
                          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-shell ring-1 ring-inset ring-line/45"
                        >
                          <span
                            className={`block h-full origin-left rounded-full ${isLowest ? "bg-verify" : "bg-ink-subtle"}`}
                            style={{
                              width: `${Math.max((value / peak) * 100, value > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </dl>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * The attribute comparison under the priced cards. The model supplies only
 * the offer ids, category and order; every cell is read from the rate row
 * those ids name, so this table cannot show a figure the cards did not
 * carry. Differing attributes lead; shared regulated terms (excess, fees,
 * hospital cover) stay even when every offer matches.
 */
export function CompareTableCard({
  title,
  category,
  productIds,
  differencesOnly = true,
}: {
  title?: string;
  category: Category;
  productIds: string[];
  differencesOnly?: boolean;
}) {
  // The reader's remembered view choice wins; the turn's own setting is the
  // default until they choose once.
  const reduce = useAppReducedMotion();
  const arriveDelay = useDeckEntranceDelay();
  // Wide-grid filtering/reordering glides this card; see OfferCardShell.
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  const [showDiffsOnly, setShowDiffsOnly] = useDifferencesOnlyPreference(differencesOnly);
  const [pinnedRow, setPinnedRow] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"default" | "excess-asc" | "excess-desc">("default");
  const views = buildComparableOptions(category, productIds);
  if (views.length < 2) return null;
  const diff = compareViews(views);
  const excessRow = diff.differing.find((row) => row.key === "excessZar");
  const sortedViews =
    sortOrder === "default" || !excessRow
      ? views
      : [...views].sort((a, b) => {
          const av = excessRow.values[a.id];
          const bv = excessRow.values[b.id];
          const an = typeof av === "number" ? av : Number.POSITIVE_INFINITY;
          const bn = typeof bv === "number" ? bv : Number.POSITIVE_INFINITY;
          if (an === bn) return 0;
          if (!Number.isFinite(an)) return 1;
          if (!Number.isFinite(bn)) return -1;
          return sortOrder === "excess-asc" ? an - bn : bn - an;
        });
  const chargeRows = buildChargeRows(category, views);
  const diffRows = [...diff.differing, ...diff.shared.filter((row) => row.regulated)];
  const allRows = [...diff.differing, ...diff.shared];
  const canToggle = allRows.length > diffRows.length;
  const rows = showDiffsOnly ? diffRows : allRows;

  return (
    <motion.article
      data-surface="card"
      data-attribute-comparison=""
      data-entrance-delay={arriveDelay}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, layoutTransitions)}
      className="flex min-w-0 flex-col gap-3 py-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="sr-only">{title ?? "How they differ"}</h3>
          <p className="mt-0.5 text-caption tabular-nums text-ink-subtle">
            {diff.differing.length} differing, {views.length} options
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {excessRow && (
            <Select
              label="Sort comparison columns"
              className="w-full min-w-0 sm:w-48"
              value={sortOrder}
              onChange={(value) => setSortOrder(value as "default" | "excess-asc" | "excess-desc")}
              options={[
                { value: "default", label: "Default order" },
                { value: "excess-asc", label: "Lowest excess first" },
                { value: "excess-desc", label: "Highest excess first" },
              ]}
            />
          )}
          {canToggle && (
            <Tooltip
              label={
                showDiffsOnly
                  ? "Show rows that are the same across these offers. Regulated shared terms stay shown"
                  : "Hide rows that are the same across these offers. Regulated shared terms stay shown"
              }
            >
              <motion.button
                type="button"
                onClick={() => setShowDiffsOnly(!showDiffsOnly)}
                whileTap={reduce ? undefined : press}
                transition={spring.snappy}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-footnote font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  showDiffsOnly
                    ? "border-verify bg-verify-soft text-ink"
                    : "border-line/90 bg-inset/80 text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                }`}
              >
                <SlidersHorizontal aria-hidden className="size-4 shrink-0" weight="bold" />
                {showDiffsOnly ? "Show all" : "Differences only"}
              </motion.button>
            </Tooltip>
          )}
        </div>
      </div>
      <ChargeComparison rows={chargeRows} views={sortedViews} entranceDelay={arriveDelay} />
      {diff.differing.length > 0 && <TermComparison rows={diff.differing} views={sortedViews} />}
      {rows.length === 0 ? (
        <p className="px-2 pb-1 text-footnote text-ink-muted">
          No published differences between these offers.
        </p>
      ) : (
        <div
          role="region"
          aria-label="Attribute comparison of the priced offers"
          className="@container min-w-0 wrap-anywhere"
        >
          <div className="divide-y divide-line @min-[40rem]:hidden">
            {sortedViews.map((view) => (
              <section key={view.id} aria-label={view.provider + " " + view.name} className="py-3">
                <h4 className="font-medium">
                  {view.provider}, {view.name}
                </h4>
                <dl>
                  {rows.map((row) => (
                    <div key={row.key} className="flex flex-wrap justify-between gap-x-3 py-1">
                      <dt className="text-ink-muted">{row.label}</dt>
                      <dd data-label={row.label} className="tabular-nums">
                        {formatValue(row.key, row.format, row.values[view.id] ?? null)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          <table className="hidden w-full table-fixed border-collapse @min-[40rem]:table">
            <caption className="sr-only">Attribute comparison of the priced offers</caption>
            <thead>
              <tr className="border-b border-line/80">
                <th
                  scope="col"
                  className="sticky left-0 z-10 w-[10rem] bg-shell pb-2.5 align-bottom"
                  aria-hidden
                />
                {sortedViews.map((view) => (
                  <th key={view.id} scope="col" className="min-w-0 px-1.5 pb-3 align-top">
                    <span className="flex flex-col items-end gap-1.5">
                      <ProviderTile name={view.provider} size="sm" />
                      <span className="text-right text-footnote font-medium text-ink">
                        {view.provider}
                        <span className="block font-normal text-ink-muted">{view.name}</span>
                      </span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/65">
              {rows.map((row) => {
                const pinned = pinnedRow === row.key;
                return (
                  <tr
                    key={row.key}
                    onClick={() =>
                      setPinnedRow((current) => (current === row.key ? null : row.key))
                    }
                    className={`group cursor-pointer transition-colors duration-micro ease-ui ${
                      pinned
                        ? "bg-accent-soft/55"
                        : "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/70"
                    }`}
                  >
                    <th
                      scope="row"
                      className={`sticky left-0 py-2.5 pr-3 text-left text-footnote transition-colors duration-micro ease-ui ${
                        pinned
                          ? "bg-accent-soft/55 font-medium text-ink"
                          : "bg-shell font-normal text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-inset/70"
                      }`}
                    >
                      {row.label}
                    </th>
                    {sortedViews.map((view) => {
                      const value = row.values[view.id] ?? null;
                      return (
                        <td key={view.id} className="px-1.5 py-2.5 text-right tabular-nums">
                          <span
                            className={
                              value === null
                                ? "text-footnote text-ink-subtle"
                                : "figure text-footnote text-ink"
                            }
                          >
                            {formatValue(row.key, row.format, value)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.article>
  );
}
