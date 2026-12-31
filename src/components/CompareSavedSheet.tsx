"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { DownloadSimple } from "@phosphor-icons/react/dist/csr/DownloadSimple";
import { Trash } from "@phosphor-icons/react/dist/csr/Trash";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { PartnerReview } from "./PartnerReview";
import { ComparisonSnapshot } from "./ComparisonSnapshot";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { Pill } from "@/components/ui/Pill";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CatchText } from "@/components/ui/CatchText";

import { Sheet } from "@/components/ui/Sheet";
import { formatZar } from "@/lib/engine/money";
import { triggerHaptic } from "@/lib/haptics";
import {
  DISMISS_OFFSET_PX,
  DISMISS_VELOCITY_PX_S,
  duration,
  ease,
  press,
  projectMomentum,
  spring,
} from "@/lib/motion";
import { productLabel } from "@/lib/categories";
import { Tooltip } from "@/components/ui/Tooltip";
import { useDifferencesOnlyPreference } from "@/lib/ui-preferences";
import {
  savedDateLabel,
  savedQuoteKey,
  type SavedGroup,
  type SavedQuote,
} from "@/lib/saved-quotes";
import { savedQuoteRateNotice } from "@/lib/rate-facts";
import { useQuote } from "@/components/quote-context";

/**
 * The aligned figures for one group, side by side: monthly, and the risk
 * amount when every quote in the group carries one. Values are copied from
 * the saved quotes exactly as kept; the full catch stays on each card
 * below, so the matrix never hides a material term behind a column.
 * The matrix covers every kept group up to the shelf limit, so a fifth or
 * sixth quote does not silently lose the at-a-glance comparison.
 */
function CompareMatrix({ group, diffOnly }: { group: SavedGroup; diffOnly: boolean }) {
  const quotes = group.quotes;
  if (quotes.length < 2) return null;

  // Fees and term costs belong to different rows, even for the same loan.
  const hasRisk = quotes.every(
    (quote) =>
      quote.riskLabel === quotes[0].riskLabel &&
      typeof quote.riskZar === "number" &&
      quote.riskZar > 0,
  );
  const riskLabel = hasRisk ? (quotes[0].riskLabel ?? "Risk amount") : null;
  const cheapestKey = savedQuoteKey(group.cheapest);

  const allRows: { label: string; values: string[]; monthly?: boolean }[] = [
    { label: "Monthly", values: quotes.map((quote) => formatZar(quote.monthlyZar)), monthly: true },
    ...(hasRisk && riskLabel
      ? [
          {
            label: riskLabel,
            values: quotes.map((quote) => formatZar(quote.riskZar ?? 0)),
          },
        ]
      : []),
  ];
  const rows = diffOnly ? allRows.filter((row) => new Set(row.values).size > 1) : allRows;

  return (
    <div
      role="region"
      aria-label="Side-by-side figures for these saved quotes. Scroll sideways to see every quote."
      tabIndex={0}
      className="overflow-x-auto overscroll-x-contain rounded-row border border-line p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <table className="w-full min-w-[26rem] border-collapse">
        <caption className="sr-only">Side-by-side figures for these saved quotes</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="sticky left-0 z-10 w-[8.5rem] bg-shell pb-2" aria-hidden>
              <span className="block w-[8.5rem]" />
            </th>
            {quotes.map((quote) => (
              <th
                key={savedQuoteKey(quote)}
                scope="col"
                className="min-w-[6rem] px-1 pb-2.5 align-top"
              >
                <span className="flex min-w-[5.5rem] flex-col items-end gap-1.5">
                  <ProviderTile name={quote.provider} size="sm" />
                  <span className="whitespace-nowrap text-right text-caption font-semibold text-ink">
                    {quote.provider}
                  </span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr
              key={row.label}
              className="group transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/70"
            >
              <th
                scope="row"
                className="sticky left-0 bg-shell py-2.5 pr-2 text-left text-footnote font-normal text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-inset/70"
              >
                <span className="block w-[8.5rem]">{row.label}</span>
              </th>
              {row.values.map((value, index) => {
                const isCheapest = row.monthly && savedQuoteKey(quotes[index]) === cheapestKey;
                return (
                  <td key={index} className="px-1 py-2.5 text-right tabular-nums">
                    <span
                      className={
                        isCheapest
                          ? "figure relative inline-block px-2.5 py-0.5 text-callout font-semibold text-verify"
                          : "figure inline-block px-2.5 py-0.5 text-callout text-ink"
                      }
                    >
                      {isCheapest && (
                        <motion.span
                          layoutId={`cheapest-cell-${group.groupKey}`}
                          aria-hidden
                          className="absolute inset-0 rounded-control border border-verify/25 bg-verify-soft"
                        />
                      )}
                      <span className="relative">{value}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? (
        <p className="pt-1 text-footnote text-ink-muted">All compared figures are the same here.</p>
      ) : (
        <p className="pt-2 text-footnote text-ink-subtle">Full catches stay on each card below.</p>
      )}
    </div>
  );
}

/**
 * Swipe-to-remove with a velocity handoff (the Sheet pattern): the row owns
 * its x motion value, so on release the finger's velocity carries into the
 * settle spring instead of dead-stopping at the constraint. Dismissal starts
 * the row's exit at once; this layer keeps travelling right underneath it.
 */
function SwipeToRemoveRow({
  onRemove,
  onReopen,
  reopenDisabled,
  label,
  children,
}: {
  onRemove: () => void;
  onReopen?: () => void;
  reopenDisabled?: boolean;
  label: string;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const reduceMotion = useAppReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const trayWidth = onReopen ? 156 : 84;

  const snapTo = (target: number, velocity = 0) => {
    setRevealed(target < 0);
    if (reduceMotion) {
      x.set(target);
      return;
    }
    animate(x, target, { ...spring.gentle, velocity });
  };

  return (
    <div className="relative overflow-hidden rounded-card">
      <div
        aria-hidden={!revealed}
        inert={!revealed}
        className="absolute inset-y-0 right-0 flex items-stretch"
        style={{ width: trayWidth }}
      >
        {onReopen && (
          <button
            type="button"
            disabled={reopenDisabled}
            aria-label={`Reopen ${label}`}
            onClick={() => {
              snapTo(0);
              onReopen();
            }}
            className="flex min-h-11 flex-1 flex-col items-center justify-center gap-1 bg-accent-fill px-2 text-caption font-semibold text-on-accent transition-opacity disabled:opacity-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-on-accent"
          >
            <ArrowRight aria-hidden className="size-4" />
            <span>Open</span>
          </button>
        )}
        <button
          type="button"
          aria-label={`Delete ${label} from saved quotes`}
          onClick={() => {
            triggerHaptic("tick");
            snapTo(0);
            onRemove();
          }}
          className="flex min-h-11 flex-1 flex-col items-center justify-center gap-1 bg-warn px-2 text-caption font-semibold text-on-warn focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-on-warn"
        >
          <Trash aria-hidden className="size-4" />
          <span>Remove</span>
        </button>
      </div>
      <motion.div
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -trayWidth, right: 0 }}
        dragElastic={{ left: 0.15, right: revealed ? 0 : 0.6 }}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          const projected = info.offset.x + projectMomentum(info.velocity.x);
          // A rightward swipe from the tray only closes it, even on a fast flick.
          const dismissRight =
            !revealed && (projected > DISMISS_OFFSET_PX || info.velocity.x > DISMISS_VELOCITY_PX_S);
          if (dismissRight) {
            triggerHaptic("tick");
            if (reduceMotion) {
              onRemove();
              return;
            }
            animate(x, 360, { ...spring.gentle, velocity: info.velocity.x });
            onRemove();
            return;
          }
          const shouldReveal = x.get() + projectMomentum(info.velocity.x) < -trayWidth * 0.45;
          if (shouldReveal !== revealed) triggerHaptic("tick");
          snapTo(shouldReveal ? -trayWidth : 0, info.velocity.x);
        }}
        className="relative bg-shell"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Flag-gated shortlist duel (NEXT_PUBLIC_BET_DUEL=1): step through one
 * same-category group quote by quote with plain Keep and Pass buttons, so
 * the decision is keyboard reachable and never drag-only. The closing panel
 * repeats only fields copied from the kept snapshots, in the reader's own
 * keeping, and the shelf and matrix below stay exactly as they were.
 */
function ShortlistDuel({ group }: { group: SavedGroup }) {
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [keptKeys, setKeptKeys] = useState<string[]>([]);
  const duelEnabled = process.env.NEXT_PUBLIC_BET_DUEL?.trim() === "1";
  if (!duelEnabled || group.quotes.length < 2) return null;

  const restart = () => {
    setKeptKeys([]);
    setIndex(0);
    setStarted(true);
  };
  const answer = (keep: boolean) => {
    const quote = group.quotes[index];
    if (!quote) return;
    if (keep) {
      const key = savedQuoteKey(quote);
      setKeptKeys((previous) => (previous.includes(key) ? previous : [...previous, key]));
    }
    setIndex((previous) => previous + 1);
  };
  const catchLine = (quote: SavedQuote) =>
    quote.finePrintCatch ? (
      <div className="rounded-row border border-line/70 bg-inset px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-snug text-catch">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          The catch
        </p>
        <p className="mt-1.5 text-pretty text-callout text-ink">{quote.finePrintCatch}</p>
      </div>
    ) : null;
  const riskLine = (quote: SavedQuote) =>
    typeof quote.riskZar === "number" ? (
      <p className="flex items-baseline justify-between gap-3 text-caption text-ink-subtle">
        <span>{quote.riskLabel ?? "Risk amount"}</span>
        <span className="figure text-ink-muted">{formatZar(quote.riskZar)}</span>
      </p>
    ) : null;

  if (!started) {
    return (
      <div>
        <Button variant="secondary" size="sm" onClick={() => setStarted(true)}>
          Decide one by one
        </Button>
      </div>
    );
  }

  const current = group.quotes[index];
  if (!current) {
    const kept = group.quotes.filter((quote) => keptKeys.includes(savedQuoteKey(quote)));
    return (
      <section
        aria-label="Decide one by one result"
        className="flex flex-col gap-3 rounded-row border border-line bg-page/55 px-4 py-4"
      >
        {kept.length === 0 ? (
          <p className="text-callout text-ink">You passed every quote. Nothing was shortlisted.</p>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {kept.map((quote) => (
                <div key={savedQuoteKey(quote)} className="flex flex-col gap-2">
                  <p className="text-callout font-semibold text-ink">You kept {quote.name}.</p>
                  <p className="text-footnote text-ink-subtle">{quote.provider}</p>
                  <p className="flex items-baseline gap-1.5">
                    <Figure value={formatZar(quote.monthlyZar)} size="figure" />
                    <span className="text-caption text-ink-subtle">/ month</span>
                  </p>
                  {catchLine(quote)}
                  {riskLine(quote)}
                </div>
              ))}
            </div>
            <p className="text-footnote text-ink-muted">
              Shortlisting records your choice. It is not an application and final terms sit with
              the provider.
            </p>
          </>
        )}
        <div>
          <Button variant="secondary" size="sm" onClick={restart}>
            Restart
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Decide one by one"
      className="flex flex-col gap-3 rounded-row border border-line bg-page/55 px-4 py-4"
    >
      <p className="text-caption tabular-nums text-ink-muted">
        Quote {index + 1} of {group.quotes.length}
      </p>
      <div className="flex flex-col gap-1">
        <p className="text-footnote text-ink-subtle">{current.provider}</p>
        <h4 className="text-pretty text-callout font-semibold leading-snug text-ink">
          {current.name}
        </h4>
      </div>
      {catchLine(current)}
      <p className="flex items-baseline gap-1.5">
        <Figure value={formatZar(current.monthlyZar)} size="figure" />
        <span className="text-caption text-ink-subtle">/ month</span>
      </p>
      {riskLine(current)}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" onClick={() => answer(true)}>
          Keep
        </Button>
        <Button variant="secondary" size="sm" onClick={() => answer(false)}>
          Pass
        </Button>
      </div>
    </section>
  );
}

/**
 * Keep one saved quote and drop the rest of its group. Cheapest stays first,
 * every option keeps its catch, and the choice is a plain button on the
 * shelf rather than a hidden swipe or a flag-gated flow.
 */
function KeepOne({
  group,
  onKeep,
}: {
  group: SavedGroup;
  onKeep: (keep: SavedQuote, drop: SavedQuote[]) => void;
}) {
  const [open, setOpen] = useState(false);
  if (group.quotes.length < 2) return null;
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Button variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Close keep one" : "Compare and keep one"}
        </Button>
      </div>
      {open && (
        <section
          aria-label="Keep one saved quote"
          className="flex flex-col gap-2.5 rounded-row border border-line bg-page/55 px-4 py-3.5"
        >
          <ul className="flex flex-col gap-3">
            {group.quotes.map((quote, index) => (
              <li
                key={savedQuoteKey(quote)}
                className="flex flex-col gap-2 rounded-row border border-line bg-shell px-3.5 py-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0">
                    <p className="min-w-0 break-words text-caption text-ink-subtle">
                      {quote.provider}
                    </p>
                    <p className="text-pretty text-callout font-semibold text-ink">{quote.name}</p>
                  </div>
                  <p className="shrink-0 text-callout font-semibold text-ink tabular-nums">
                    {formatZar(quote.monthlyZar)}{" "}
                    <span className="text-caption font-normal text-ink-muted">/ month</span>
                  </p>
                </div>
                {quote.finePrintCatch && (
                  <p className="text-pretty text-footnote text-ink">
                    <span className="font-semibold text-catch">Catch: </span>
                    {quote.finePrintCatch}
                  </p>
                )}
                <div>
                  <Button
                    variant={index === 0 ? "primary" : "secondary"}
                    size="sm"
                    aria-label={`Keep ${quote.provider} ${quote.name} and remove the others`}
                    onClick={() => {
                      setOpen(false);
                      onKeep(
                        quote,
                        group.quotes.filter(
                          (candidate) => savedQuoteKey(candidate) !== savedQuoteKey(quote),
                        ),
                      );
                    }}
                  >
                    Keep this one
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * The compare shelf, side by side. Each row is a quote the server already
 * approved for this turn, so the sheet never introduces a figure the rate
 * table did not return: it sorts, names the spread, and gets out of the way.
 */
export function CompareSavedSheet({
  open,
  onClose,
  total,
  groups,
  onRemove,
  onRestore,
  onKeepOnly,
  onClear,
  onReopen,
  chatId,
}: {
  open: boolean;
  onClose: () => void;
  total: number;
  groups: SavedGroup[];
  onRemove: (key: string) => void;
  /** Puts a just removed quote back on the shelf, exactly as kept. */
  onRestore?: (quote: SavedQuote) => void;
  /** Keeps one quote and drops the others in its group in a single step. */
  onKeepOnly?: (keep: SavedQuote, drop: SavedQuote[]) => void;
  onClear: () => void;
  onReopen: (quote: SavedQuote) => void;
  /** Chat session id for generating the advisor share URL. */
  chatId?: string | null;
}) {
  const { openingProductId, lockError, clearLockError } = useQuote();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  // The same remembered view choice as the comparison table, so the shelf
  // opens the way the reader last left it. First visit matches the
  // generative compare card's differences-only default on both surfaces.
  const [diffOnly, setDiffOnly] = useDifferencesOnlyPreference(true);
  const [removed, setRemoved] = useState<SavedQuote | null>(null);
  const [keptNotice, setKeptNotice] = useState("");
  const [online, setOnline] = useState(true);
  // All quotes flat, for the snapshot share button.
  const allQuotes = groups.flatMap((g) => g.quotes);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  // Swipe-to-remove works for touch and pointer alike (direction-locked,
  // so sheet scrolling is unaffected); the X button stays as the fallback.
  const reduce = useAppReducedMotion();
  const removedTimer = useRef<number | undefined>(undefined);
  const undoNotice = useRef<HTMLDivElement>(null);
  const restoringKey = useRef<string | null>(null);
  const lockErrorRef = useRef<HTMLParagraphElement | null>(null);

  // A refused Reopen can land while the reader is scrolled to the bottom of a
  // long shelf: bring the alert to them instead of leaving them at the row
  // with a silently restored button.
  useEffect(() => {
    if (lockError) {
      lockErrorRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [lockError, reduce]);

  useEffect(
    () => () => {
      if (removedTimer.current !== undefined) window.clearTimeout(removedTimer.current);
    },
    [],
  );

  // Transient confirmations and download feedback belong to the visit that opened the
  // shelf: closing it disarms "Clear all" rather than leaving the destructive panel armed
  // (possibly against a different quote count) for the next open.
  /* oxlint-disable react/set-state-in-effect -- resetting transient shelf state when it closes */
  useEffect(() => {
    if (open) return;
    setConfirmClear(false);
    setDownloadError(null);
    setDownloaded(null);
    setRemoved(null);
    setKeptNotice("");
    if (removedTimer.current !== undefined) window.clearTimeout(removedTimer.current);
  }, [open]);
  /* oxlint-enable react/set-state-in-effect */

  const handleRemove = (quote: SavedQuote) => {
    const keyboard = document.activeElement?.matches(":focus-visible");
    onRemove(savedQuoteKey(quote));
    if (!onRestore) return;
    setRemoved(quote);
    if (removedTimer.current !== undefined) window.clearTimeout(removedTimer.current);
    if (keyboard) {
      requestAnimationFrame(() => undoNotice.current?.querySelector("button")?.focus());
    }
    scheduleUndoExpiry();
  };

  function scheduleUndoExpiry() {
    window.clearTimeout(removedTimer.current);
    removedTimer.current = window.setTimeout(() => setRemoved(null), 6000);
  }

  const handleKeepOnly = (keep: SavedQuote, drop: SavedQuote[]) => {
    if (onKeepOnly) onKeepOnly(keep, drop);
    else for (const quote of drop) onRemove(savedQuoteKey(quote));
    setKeptNotice(
      `Kept ${keep.name}. Removed ${drop.length} other ${drop.length === 1 ? "quote" : "quotes"} from the shelf.`,
    );
    setRemoved(null);
  };

  const download = async (quote: SavedQuote) => {
    const key = savedQuoteKey(quote);
    if (downloading) return;
    setDownloading(key);
    setDownloadError(null);
    try {
      const { downloadQuoteSchedule } = await import("@/lib/quote-pdf");
      await downloadQuoteSchedule({ quote });
      setDownloaded(key);
    } catch {
      setDownloadError("The PDF schedule could not be generated on this device. Try again.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Saved quotes" snap="tall">
      <div className="flex flex-col gap-5 pb-1">
        <p className="max-w-narrow text-callout text-ink-muted">
          {total === 0
            ? "Quotes you keep wait here, so you can weigh them side by side."
            : `${total} ${total === 1 ? "quote" : "quotes"} kept on this device. They survive closing the tab and expire after 30 days.`}
        </p>

        {!online && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-row border border-line bg-inset px-4 py-3 text-footnote text-ink"
          >
            <WarningCircle
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-ink-subtle"
              weight="fill"
            />
            <span>
              You are offline. Saved quotes stay readable. Figures were checked on the dates below;
              reopen needs a connection to check fresh terms.
            </span>
          </p>
        )}

        {keptNotice && (
          <p
            role="status"
            className="rounded-row border border-line bg-inset px-4 py-3 text-footnote text-ink"
          >
            {keptNotice}
          </p>
        )}

        {/* A refused Reopen keeps this sheet up (its button shows the retry),
            so the refusal is stated here too: the dock copy sits behind the
            sheet's scrim where it cannot be seen. */}
        {lockError && (
          <p
            ref={lockErrorRef}
            role="alert"
            className="flex items-start gap-2 rounded-row border border-warn/35 bg-warn-soft/40 px-4 py-3 text-footnote text-ink"
          >
            <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
            <span className="flex-1">{lockError}</span>
            <motion.button
              type="button"
              onClick={clearLockError}
              aria-label="Dismiss proposal error"
              whileTap={press}
              transition={spring.snappy}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <X aria-hidden className="size-4" />
            </motion.button>
          </p>
        )}

        {groups.length === 0 && (
          <div className="flex flex-col items-start gap-2.5 rounded-card bg-inset/75 px-5 py-8 text-left">
            <p className="text-callout font-medium text-ink">Compare your favourites</p>
            <p className="max-w-narrow text-footnote text-ink-muted">
              Keep two offers in the same category to see price and catch side by side.
            </p>
            <Button variant="secondary" size="sm" onClick={onClose} className="mt-1">
              Back to results
            </Button>
          </div>
        )}

        <AnimatePresence mode="popLayout" initial={false}>
          {groups.map((group, index) => (
            <motion.section
              key={group.groupKey}
              layout
              exit={{ opacity: 0, y: -6 }}
              transition={spring.gentle}
              aria-labelledby={`saved-group-${index}`}
              className="flex flex-col gap-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <h3
                  id={`saved-group-${index}`}
                  className="text-caption font-semibold text-ink-subtle"
                >
                  {Array.from(
                    new Set(group.quotes.map((q) => productLabel(q.category, q.productId))),
                  ).join(", ")}
                </h3>
                {group.quotes.length > 1 && (
                  <span className="flex flex-wrap items-center gap-2">
                    <p className="text-caption tabular-nums text-ink-muted">
                      {group.spreadZar > 0
                        ? `${formatZar(group.spreadZar)} a month apart`
                        : "Same monthly price"}
                    </p>
                    <Tooltip
                      label={
                        diffOnly
                          ? "Show figures that are the same across these quotes"
                          : "Hide figures that are the same across these quotes"
                      }
                    >
                      <motion.button
                        type="button"
                        onClick={() => setDiffOnly(!diffOnly)}
                        whileTap={press}
                        transition={spring.snappy}
                        className={`inline-flex min-h-11 items-center rounded-full border px-3 text-caption font-medium transition-[color,border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          diffOnly
                            ? "border-verify bg-verify-soft text-ink"
                            : "border-line bg-inset/80 text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                        }`}
                      >
                        {diffOnly ? "Show all" : "Differences only"}
                      </motion.button>
                    </Tooltip>
                  </span>
                )}
                {group.quotes.length > 1 &&
                  group.dearest.monthlyZar > group.cheapest.monthlyZar && (
                    <div aria-hidden className="relative h-2 w-full rounded-full bg-line">
                      {group.quotes.map((quote) => (
                        <span
                          key={savedQuoteKey(quote)}
                          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                            savedQuoteKey(quote) === savedQuoteKey(group.cheapest)
                              ? "h-4 w-2 bg-verify"
                              : "h-3.5 w-1.5 bg-ink-subtle"
                          }`}
                          style={{
                            left: `${((quote.monthlyZar - group.cheapest.monthlyZar) / (group.dearest.monthlyZar - group.cheapest.monthlyZar)) * 100}%`,
                          }}
                        />
                      ))}
                    </div>
                  )}
              </div>

              <CompareMatrix group={group} diffOnly={diffOnly} />

              <PartnerReview
                key={group.quotes.map(savedQuoteKey).join("|")}
                quotes={group.quotes}
              />
              <ShortlistDuel
                key={`duel-${group.groupKey}-${group.quotes.map((quote) => savedQuoteKey(quote)).join("|")}`}
                group={group}
              />
              <KeepOne
                key={`keep-one-${group.groupKey}-${group.quotes.map((quote) => savedQuoteKey(quote)).join("|")}`}
                group={group}
                onKeep={handleKeepOnly}
              />

              <ul className="flex flex-col gap-2.5">
                <AnimatePresence mode="popLayout" initial={false}>
                  {group.quotes.map((quote) => {
                    const key = savedQuoteKey(quote);
                    const cheapest =
                      group.quotes.length > 1 && key === savedQuoteKey(group.cheapest);
                    return (
                      <motion.li
                        key={key}
                        layout={reduce ? false : "position"}
                        exit={{ opacity: 0 }}
                        transition={
                          reduce
                            ? { duration: 0 }
                            : { layout: spring.gentle, opacity: { duration: duration.micro } }
                        }
                      >
                        <SwipeToRemoveRow
                          label={`${quote.provider} ${quote.name}`}
                          onRemove={() => handleRemove(quote)}
                          onReopen={quote.evidence ? () => onReopen(quote) : undefined}
                          reopenDisabled={openingProductId === quote.productId || !online}
                        >
                          <article className="rounded-card border border-line bg-page/55 px-5 py-4">
                            <header className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <ProviderTile name={quote.provider} size="md" />
                                <div className="min-w-0">
                                  <p className="min-w-0 break-words text-footnote text-ink-subtle">
                                    {quote.provider}
                                  </p>
                                  <h4 className="mt-0.5 text-pretty text-callout font-semibold leading-snug text-ink">
                                    {quote.name}
                                  </h4>
                                </div>
                              </div>
                              <Tooltip label="Remove from shelf">
                                <motion.button
                                  type="button"
                                  onClick={() => handleRemove(quote)}
                                  ref={(node) => {
                                    if (!node || restoringKey.current !== key) return;
                                    restoringKey.current = null;
                                    requestAnimationFrame(() => {
                                      node.focus({ preventScroll: true });
                                      node.scrollIntoView?.({ block: "nearest" });
                                    });
                                  }}
                                  whileTap={press}
                                  transition={spring.snappy}
                                  aria-label={`Remove ${quote.provider} ${quote.name} from saved quotes`}
                                  className="-mr-1 -mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-[color,background-color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                >
                                  <X aria-hidden className="size-4" />
                                </motion.button>
                              </Tooltip>
                            </header>

                            {quote.finePrintCatch && (
                              <div className="mt-3 rounded-row border border-line/70 bg-inset px-3.5 py-3">
                                <p className="flex items-center gap-1.5 text-caption font-semibold leading-snug text-catch">
                                  <WarningCircle
                                    aria-hidden
                                    className="size-3.5 shrink-0"
                                    weight="fill"
                                  />
                                  The catch
                                </p>
                                <p className="mt-1.5 text-pretty text-callout text-ink">
                                  <CatchText text={quote.finePrintCatch} />
                                </p>
                              </div>
                            )}

                            {(() => {
                              const rateNotice = savedQuoteRateNotice(quote);
                              return (
                                <>
                                  <p className="mt-2 text-caption text-ink-subtle">
                                    Figures checked {savedDateLabel(quote.savedAt)}
                                  </p>
                                  {rateNotice && (
                                    <p className="mt-2 rounded-row border border-line/70 bg-inset px-3 py-2 text-footnote text-ink">
                                      {rateNotice}
                                    </p>
                                  )}
                                </>
                              );
                            })()}

                            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
                              <div className="flex items-baseline gap-1.5">
                                <Figure value={formatZar(quote.monthlyZar)} size="figure" />
                                <span className="text-caption text-ink-subtle">/ month</span>
                              </div>
                              {cheapest && (
                                <Pill tone="verify" dot>
                                  Cheapest here
                                </Pill>
                              )}
                            </div>

                            {group.quotes.length > 1 && !cheapest && (
                              <p className="mt-1.5 text-caption tabular-nums text-ink-subtle">
                                +{formatZar(quote.monthlyZar - group.cheapest.monthlyZar)} a month
                                over the cheapest here
                              </p>
                            )}

                            {quote.riskLabel &&
                              typeof quote.riskZar === "number" &&
                              quote.riskZar > 0 && (
                                <p className="mt-2 flex items-baseline justify-between gap-3 text-caption text-ink-subtle">
                                  <span>{quote.riskLabel}</span>
                                  <span className="figure text-ink-muted">
                                    {formatZar(quote.riskZar)}
                                  </span>
                                </p>
                              )}

                            <div className="mt-3 flex flex-wrap items-center gap-1">
                              {quote.evidence && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  loading={openingProductId === quote.productId}
                                  disabled={!online}
                                  onClick={() => onReopen(quote)}
                                  icon={<ArrowRight aria-hidden className="size-4" />}
                                >
                                  {openingProductId === quote.productId ? "Reopening…" : "Reopen"}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                loading={downloading === key}
                                onClick={() => void download(quote)}
                                icon={<DownloadSimple aria-hidden className="size-4" />}
                              >
                                {downloading === key
                                  ? "Downloading schedule…"
                                  : downloaded === key
                                    ? "Download again"
                                    : "Download schedule"}
                              </Button>
                            </div>
                          </article>
                        </SwipeToRemoveRow>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </motion.section>
          ))}
        </AnimatePresence>

        {/* The destructive clear lives at the foot of the shelf, past every
            row's Reopen/Download actions — never beside a save-shaped button.
            The confirm panel spreads Cancel and Clear all to opposite edges. */}
        {total > 0 && !confirmClear && (
          <div className="flex">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmClear(true)}
              aria-label="Clear every saved quote"
              icon={<Trash aria-hidden className="size-4" />}
            >
              Clear
            </Button>
          </div>
        )}

        {confirmClear && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-row border border-warn/35 bg-warn-soft/40 p-4"
          >
            <div className="flex flex-col gap-1">
              <p className="text-callout font-medium text-ink">
                Clear all {total} saved {total === 1 ? "quote" : "quotes"}?
              </p>
              <p className="text-footnote text-ink-muted">This cannot be undone.</p>
            </div>
            <div className="flex w-full items-center justify-between gap-3">
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  onClear();
                  setConfirmClear(false);
                }}
                icon={<Trash aria-hidden className="size-4" />}
              >
                Clear all
              </Button>
            </div>
          </div>
        )}

        {downloadError && (
          <p role="alert" className="flex items-start gap-1.5 text-footnote text-warn">
            <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0" weight="fill" />
            {downloadError}
          </p>
        )}

        <p className="border-t border-line pt-3 text-footnote text-ink-subtle">
          Saved figures reflect the rates or details used at the time. Confirm current prices,
          eligibility and final terms with the provider.
        </p>

        {/* Share with advisor — Pi Roam inspired snapshot export.
            Only shown when there are quotes and a chatId to anchor the link. */}
        {chatId && allQuotes.length > 0 && (
          <div className="flex items-center border-t border-line pt-2">
            <ComparisonSnapshot chatId={chatId} quotes={allQuotes} />
          </div>
        )}

        {/* At the end with sticky bottom: a removal happens wherever the
            reader is scrolled, and a toast anchored at the content top
            would sit hundreds of pixels off-screen (measured -783px)
            until its 6-second Undo window closed. */}
        <AnimatePresence initial={false}>
          {removed && onRestore && (
            <motion.div
              ref={undoNotice}
              onFocus={() => window.clearTimeout(removedTimer.current)}
              onBlur={scheduleUndoExpiry}
              role="status"
              initial={{ opacity: 0, y: reduce ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : 4 }}
              transition={{ duration: duration.short, ease: ease.out }}
              className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-row border border-line-strong bg-shell px-4 py-3 shadow-lift"
            >
              <p className="text-footnote text-ink">
                Removed {removed.provider} {removed.name}.
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  restoringKey.current = savedQuoteKey(removed);
                  onRestore(removed);
                  setRemoved(null);
                }}
              >
                Undo
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  );
}
