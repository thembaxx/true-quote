"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import type { DeckCardRow } from "@/components/deck-context";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { CatchText } from "@/components/ui/CatchText";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import {
  buildComparisonMatrix,
  comparePlansShareText,
  MAX_COMPARE_PLANS,
} from "@/lib/compare-plans";
import { duration, ease, press, spring } from "@/lib/motion";

/**
 * Interactive slide-over drawer for contrasting up to four plans side by side.
 * Every figure and condition comes straight from the registered deck rows:
 * catches lead the matrix, differences-only keeps catches pinned, and every
 * column traces back to its rate source and effective date.
 */
export function PlanCompareDrawer({
  open,
  onClose,
  selectedPlans,
  availablePlans,
  initialCadence = "monthly",
  onRemove,
  onAdd,
  onClear,
  returnFocus,
}: {
  open: boolean;
  onClose: () => void;
  selectedPlans: readonly DeckCardRow[];
  availablePlans: readonly DeckCardRow[];
  initialCadence?: "monthly" | "annual";
  onRemove: (productId: string) => void;
  onAdd: (productId: string) => void;
  onClear: () => void;
  returnFocus?: () => HTMLElement | null;
}) {
  const reduce = useAppReducedMotion();
  const [cadenceOverride, setCadenceOverride] = useState<"monthly" | "annual" | null>(null);
  const [diffOnly, setDiffOnly] = useState(false);
  const [addValue, setAddValue] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addSelectId = useId();

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const requestedCadence = cadenceOverride ?? initialCadence;
  const matrix = buildComparisonMatrix(selectedPlans, requestedCadence, diffOnly);
  const selectedIdSet = new Set(selectedPlans.map((p) => p.productId));
  const addablePlans = availablePlans.filter((p) => !selectedIdSet.has(p.productId));
  const canAddMore = selectedPlans.length < MAX_COMPARE_PLANS && addablePlans.length > 0;

  async function handleCopy() {
    if (selectedPlans.length === 0) return;
    const text = comparePlansShareText(selectedPlans, matrix.cadence);
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.className = "sr-only";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        area.remove();
      } catch {
        ok = false;
      }
    }
    setCopyState(ok ? "copied" : "failed");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyState("idle"), 2400);
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        setCopyState("idle");
        onClose();
      }}
      returnFocus={returnFocus}
      title={`Compare plans (${selectedPlans.length} of ${MAX_COMPARE_PLANS})`}
      sidebar
      wide
      snap="tall"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={selectedPlans.length === 0}
            onClick={() => {
              onClear();
              onClose();
            }}
            className="inline-flex min-h-11 items-center rounded-control px-3 text-callout font-medium text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-45"
          >
            Clear selection
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              type="button"
              disabled={selectedPlans.length < 2}
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-2 rounded-control bg-accent-fill px-4 text-callout font-semibold text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:bg-inset disabled:text-ink-muted"
            >
              <AnimatePresence mode="wait" initial={false}>
                {copyState === "copied" ? (
                  <motion.span
                    key="copied"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                    animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                    transition={{ duration: duration.micro, ease: ease.out }}
                    className="inline-flex"
                  >
                    <Check aria-hidden className="size-4" weight="bold" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="copy"
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                    animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                    transition={{ duration: duration.micro, ease: ease.out }}
                    className="inline-flex"
                  >
                    <Copy aria-hidden className="size-4" />
                  </motion.span>
                )}
              </AnimatePresence>
              <span>
                {copyState === "copied"
                  ? "Copied"
                  : copyState === "failed"
                    ? "Copy blocked"
                    : "Copy summary"}
              </span>
            </motion.button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {matrix.comparableAnnual && (
              <div
                role="group"
                aria-label="Price period"
                className="inline-flex items-center rounded-control bg-inset p-1"
              >
                {(["monthly", "annual"] as const).map((mode) => {
                  const active = matrix.cadence === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCadenceOverride(mode)}
                      className={`min-h-11 rounded-mini px-3 text-callout font-medium transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        active
                          ? "bg-shell text-ink shadow-rest"
                          : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                      }`}
                    >
                      {mode === "monthly" ? "Monthly" : "Annual"}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              aria-pressed={diffOnly}
              disabled={selectedPlans.length < 2}
              onClick={() => setDiffOnly((prev) => !prev)}
              className={`min-h-11 rounded-control border px-3.5 text-callout font-medium transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-45 ${
                diffOnly
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-shell text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset"
              }`}
            >
              Differences only
            </button>
          </div>

          {canAddMore && (
            <div className="flex items-center gap-2">
              <label htmlFor={addSelectId} className="sr-only">
                Add another plan to compare
              </label>
              <select
                id={addSelectId}
                value={addValue}
                onChange={(event) => {
                  const nextId = event.target.value;
                  if (!nextId) return;
                  onAdd(nextId);
                  setAddValue("");
                }}
                className="min-h-11 max-w-[16rem] rounded-control border border-line bg-shell px-3 text-callout text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <option value="">
                  Add a plan ({selectedPlans.length}/{MAX_COMPARE_PLANS})
                </option>
                {addablePlans.map((plan) => (
                  <option key={plan.productId} value={plan.productId}>
                    {plan.provider} {plan.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {copyState !== "idle" && (
          <p role="status" className="text-footnote text-ink-muted">
            {copyState === "copied"
              ? "Copied catches, prices, differences, and rate sources."
              : "Clipboard access was blocked. Select the text in the table to copy it."}
          </p>
        )}

        {selectedPlans.length < 2 ? (
          <div className="space-y-3 border-y border-line py-8 text-center">
            <p className="text-body font-medium text-ink">
              Select at least two plans to compare side by side.
            </p>
            <p className="text-callout text-ink-muted">
              You can contrast up to {MAX_COMPARE_PLANS} plans at once.
            </p>
            {canAddMore && (
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {addablePlans.slice(0, 4).map((plan) => (
                  <button
                    key={plan.productId}
                    type="button"
                    onClick={() => onAdd(plan.productId)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line bg-shell px-3.5 text-callout font-medium text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Plus aria-hidden className="size-4" />
                    {plan.provider} {plan.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div
            role="region"
            aria-label="Side-by-side plan comparison table. Scroll sideways to view all plans."
            tabIndex={0}
            className="overflow-x-auto overscroll-x-contain rounded-row border border-line bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <table
              className="w-full border-collapse text-left"
              style={{ minWidth: `${Math.max(36, 10 + selectedPlans.length * 13)}rem` }}
            >
              <caption className="sr-only">
                Side-by-side comparison of {selectedPlans.length} plans, starting with each
                plan&apos;s catch.
              </caption>
              <thead>
                <tr className="border-b border-line align-top">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 w-[10.5rem] bg-shell px-3.5 py-3.5 text-footnote font-medium text-ink-muted"
                  >
                    Feature
                  </th>
                  {selectedPlans.map((plan) => (
                    <th
                      key={plan.productId}
                      scope="col"
                      className="min-w-[12.5rem] border-l border-line px-3.5 py-3.5 align-top"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <ProviderTile name={plan.provider} size="sm" />
                          <div className="min-w-0">
                            <p className="text-callout font-semibold text-ink">{plan.provider}</p>
                            <p className="text-footnote font-normal text-ink-muted">{plan.name}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${plan.provider} ${plan.name} from comparison`}
                          onClick={() => onRemove(plan.productId)}
                          className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-control text-ink-muted transition-colors duration-micro ease-ui motion-safe:active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <X aria-hidden className="size-4" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr className="bg-catch-soft/35 align-top dark:bg-catch-soft/45">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-catch-soft/90 px-3.5 py-3.5 text-footnote font-semibold text-catch dark:bg-catch-soft"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <WarningCircle aria-hidden className="size-4 shrink-0" weight="fill" />
                      The catch
                    </span>
                  </th>
                  {matrix.catches.map((catchText, index) => (
                    <td
                      key={selectedPlans[index].productId}
                      className="border-l border-line px-3.5 py-3.5 text-pretty text-callout text-ink"
                    >
                      <CatchText text={catchText} />
                    </td>
                  ))}
                </tr>

                <tr className="align-top">
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-shell px-3.5 py-3.5 text-footnote font-medium text-ink-muted"
                  >
                    {matrix.priceRow.label}
                  </th>
                  {matrix.priceRow.formatted.map((amount, index) => {
                    const isLowest = matrix.priceRow.isLowest[index];
                    const delta = matrix.priceRow.deltasFromLowest[index];
                    return (
                      <td
                        key={selectedPlans[index].productId}
                        className={`border-l border-line px-3.5 py-3.5 tabular-nums ${
                          isLowest ? "bg-verify-soft/60" : ""
                        }`}
                      >
                        <p className="figure text-title-3 font-semibold text-ink">{amount}</p>
                        <p
                          className={`mt-0.5 text-footnote ${
                            isLowest ? "font-semibold text-verify" : "text-ink-muted"
                          }`}
                        >
                          {isLowest
                            ? `Lowest here / ${matrix.priceRow.period}`
                            : delta
                              ? `${delta} / ${matrix.priceRow.period}`
                              : matrix.priceRow.allEqual
                                ? `Same / ${matrix.priceRow.period}`
                                : `/ ${matrix.priceRow.period}`}
                        </p>
                      </td>
                    );
                  })}
                </tr>

                {matrix.rows.map((row) => (
                  <tr
                    key={row.key}
                    className="align-top transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/50"
                  >
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-shell px-3.5 py-3 text-footnote font-medium text-ink-muted"
                    >
                      {row.label}
                    </th>
                    {row.values.map((value, index) => (
                      <td
                        key={`${row.key}-${selectedPlans[index].productId}`}
                        className={`border-l border-line px-3.5 py-3 text-callout ${
                          row.isSource ? "text-footnote text-ink-muted" : "text-ink"
                        } ${row.numeric ? "tabular-nums" : ""}`}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {diffOnly && matrix.hiddenIdenticalCount > 0 && selectedPlans.length >= 2 && (
          <p role="status" className="text-footnote text-ink-muted">
            Hiding {matrix.hiddenIdenticalCount} identical{" "}
            {matrix.hiddenIdenticalCount === 1 ? "row" : "rows"}. Each plan&apos;s catch and rate
            source stay visible.
          </p>
        )}

        <p className="text-footnote text-ink-muted">
          Indicative amounts from the dated rate tables shown above. Final terms sit with each
          provider.
        </p>
      </div>
    </Sheet>
  );
}
