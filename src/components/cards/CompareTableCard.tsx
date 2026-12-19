"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Tooltip } from "@/components/ui/Tooltip";
import { useDeckEntranceDelay, useDeckLayoutTransitions } from "@/components/deck-context";
import { useDifferencesOnlyPreference } from "@/lib/ui-preferences";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { buildComparableOptions, compareViews } from "@/lib/compare-attributes";
import { formatZar } from "@/lib/engine/money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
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
  const views = buildComparableOptions(category, productIds);
  if (views.length < 2) return null;
  const diff = compareViews(views);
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
      className="flex flex-col gap-3 rounded-card border border-line/85 bg-shell px-5 py-4 dark:border-line"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-callout font-semibold leading-snug text-ink">
            {title ?? "How they differ"}
          </h3>
        </div>
        {canToggle && (
          <Tooltip label="Hide rows that are the same across these offers. Regulated shared terms stay shown">
            <motion.button
              type="button"
              aria-pressed={showDiffsOnly}
              onClick={() => setShowDiffsOnly(!showDiffsOnly)}
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-footnote font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                showDiffsOnly
                  ? "border-accent/30 bg-accent-soft/65 text-accent"
                  : "border-line/90 bg-inset/80 text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
              }`}
            >
              <SlidersHorizontal aria-hidden className="size-4 shrink-0" weight="bold" />
              {showDiffsOnly ? "Differences only" : "All terms"}
            </motion.button>
          </Tooltip>
        )}
      </div>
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
            {views.map((view) => (
              <section key={view.id} aria-label={view.provider + " " + view.name} className="py-3">
                <h4 className="font-semibold">
                  {view.provider} · {view.name}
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
                {views.map((view) => (
                  <th key={view.id} scope="col" className="min-w-0 px-1.5 pb-3 align-top">
                    <span className="flex flex-col items-end gap-1.5">
                      <ProviderTile name={view.provider} size="sm" />
                      <span className="text-right text-footnote font-semibold text-ink">
                        {view.provider}
                        <span className="block font-normal text-ink-muted">{view.name}</span>
                      </span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/65">
              {rows.map((row) => (
                <tr
                  key={row.key}
                  className="group transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/70"
                >
                  <th
                    scope="row"
                    className="sticky left-0 bg-shell py-2.5 pr-3 text-left text-footnote font-normal text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-inset/70"
                  >
                    {row.label}
                  </th>
                  {views.map((view) => {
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </motion.article>
  );
}
