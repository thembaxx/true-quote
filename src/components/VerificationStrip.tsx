"use client";

import { useState } from "react";
import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { SealCheck } from "@phosphor-icons/react/dist/csr/SealCheck";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { motion } from "motion/react";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { formatEffectiveDate, rateCardFor } from "@/components/RateCardNote";
import { productSource, type DeskCategory } from "@/lib/categories";
import type { VerificationReport } from "@/lib/verify/grounding";
import { keepMoneyTogether } from "@/lib/keep-money";
import { press, spring } from "@/lib/motion";
import { Tooltip } from "@/components/ui/Tooltip";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** One verified offer in the turn, enough to name the rate table behind it. */
export interface ReceiptOffer {
  productId: string;
  category: DeskCategory;
}

interface SourceLine {
  key: string;
  label: string;
  detail?: string;
  /** Publisher behind the line, for its tile; absent on category fallbacks. */
  publisher?: string;
}

/**
 * At most one line per published rate card (per scheme and vintage), and one
 * per indicative dataset vintage, so insurance and credit receipts name
 * their table the way medical receipts name the scheme card.
 */
function sourceLines(offers: readonly ReceiptOffer[]): SourceLine[] {
  const seen = new Set<string>();
  const lines: SourceLine[] = [];

  for (const offer of offers) {
    const source = rateCardFor(offer.productId);
    if (source) {
      const key = `${offer.category}:${source.publisher}:${source.meta.effectiveFrom}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({
        key,
        label: source.published
          ? `${source.publisher} rate card`
          : `${source.publisher} indicative dataset`,
        detail: source.published
          ? `effective ${formatEffectiveDate(source.meta.effectiveFrom)}`
          : `revalidated ${formatEffectiveDate(source.meta.effectiveFrom)}`,
        publisher: source.publisher,
      });
      continue;
    }

    const label = productSource(offer.category, offer.productId);
    if (seen.has(label)) continue;
    seen.add(label);
    lines.push({ key: label, label });
  }

  return lines;
}

/**
 * The receipt on a finished turn: a compact, tappable line. The sheet holds the
 * detail; an unverified turn states the gap in the open instead of hiding it.
 */
export function VerificationPill({
  report,
  onRetry,
  retrying = false,
  stale = false,
  offers = [],
}: {
  report: VerificationReport;
  onRetry?: () => void;
  retrying?: boolean;
  stale?: boolean;
  /** Verified offers in this turn, so the receipt can name their rate tables. */
  offers?: readonly ReceiptOffer[];
}) {
  const [open, setOpen] = useState(false);
  const { ok, figures, traced, calls, errors, warnings } = report;
  const sources = sourceLines(offers);
  const unmatchedProse = warnings.some((warning) => warning.code === "untraced_prose");
  const findings = [...errors, ...warnings].filter(
    (finding, index, all) =>
      all.findIndex((item) => item.code === finding.code && item.message === finding.message) ===
      index,
  );

  if (figures === 0 && findings.length === 0) return null;

  if (!ok) {
    return (
      <motion.div
        role="alert"
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring.gentle}
        className="flex flex-col gap-3 rounded-sheet border border-warn/30 bg-shell p-4"
      >
        <div className="flex flex-col gap-2 rounded-row bg-warn-soft/45 px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-caption font-semibold text-warn">
            <WarningCircle aria-hidden className="size-4" weight="fill" />
            Unmatched, do not shortlist
          </p>
          <p className="text-callout text-ink">
            {plural(errors.length, "figure")} did not match their source datasets. Quotes on this
            turn cannot be shortlisted.
          </p>
          {findings.length > 0 && (
            <ul className="flex list-disc flex-col gap-0.5 pl-5 text-caption text-ink-muted">
              {findings.slice(0, 3).map((finding) => (
                <li key={`${finding.code}-${finding.message}`}>
                  {keepMoneyTogether(finding.message)}
                </li>
              ))}
            </ul>
          )}
        </div>
        {onRetry && (
          <motion.button
            type="button"
            onClick={retrying ? undefined : onRetry}
            aria-disabled={retrying || undefined}
            aria-busy={retrying}
            whileTap={retrying ? undefined : press}
            transition={spring.snappy}
            className="mx-1 mb-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-control border border-warn/40 bg-shell px-4 text-footnote font-semibold text-ink transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-warn/70 aria-disabled:pointer-events-none aria-disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowClockwise aria-hidden className="size-4" weight="bold" />
            {retrying ? "Comparing again…" : "Compare again"}
          </motion.button>
        )}
      </motion.div>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring.gentle}
        className="w-full"
      >
        <Tooltip
          label={
            !stale && !unmatchedProse
              ? `${plural(traced, "figure")} matched. Inspect the rate tables and matching notes`
              : "Inspect the rate tables and matching notes"
          }
        >
          <motion.button
            type="button"
            onClick={() => setOpen(true)}
            whileTap={press}
            transition={spring.snappy}
            className="group inline-flex min-h-11 w-fit flex-wrap items-center gap-x-2 gap-y-0 rounded-xs py-2 text-body text-ink-muted transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {!stale && !unmatchedProse && (
              <SealCheck aria-hidden className="size-4 shrink-0 text-verify" />
            )}
            <span className="text-left tabular-nums">
              <span className="font-medium text-ink">Sources and checks</span>
              {unmatchedProse ? (
                <span className="font-medium text-warn">
                  Unmatched figures in the written reply
                </span>
              ) : warnings.length > 0 ? (
                <span className="font-medium text-warn">{plural(warnings.length, "note")}</span>
              ) : null}
            </span>
            <CaretRight
              aria-hidden
              className="size-3.5 text-ink-subtle transition-transform duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
            />
          </motion.button>
        </Tooltip>
      </motion.div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={stale ? "Original sources" : "Sources and checks"}
      >
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex items-center gap-2.5 rounded-row border border-verify/30 bg-verify-soft/60 px-4 py-3.5">
            {!stale && !unmatchedProse && (
              <SealCheck aria-hidden className="size-5 shrink-0 text-verify" />
            )}
            <div>
              <p className="text-body text-ink">
                {stale
                  ? "The rate source has changed since this comparison."
                  : unmatchedProse
                    ? "Some figures in the written reply could not be matched."
                    : "The figures match the datasets behind them."}
              </p>
              <p className="text-caption tabular-nums text-ink-muted">
                {plural(traced, "figure")} re-derived from {plural(calls, "tool result")}.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-caption font-semibold text-ink-subtle">Source</p>
            <ul className="flex flex-col gap-1">
              {sources.map((source) => (
                <li
                  key={source.key}
                  className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2 text-body"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {source.publisher && <ProviderTile name={source.publisher} size="sm" />}
                    <span className="font-medium text-ink">{source.label}</span>
                  </span>
                  {source.detail && (
                    <span className="tabular-nums text-ink-muted">{source.detail}</span>
                  )}
                </li>
              ))}
            </ul>
            {!sources.length && (
              <p className="text-body text-ink-muted">
                No named rate card was recorded for this reply.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-caption font-semibold text-ink-subtle">How matching works</p>
            <p className="text-body text-ink-muted">
              The cards are built only from the tool results in this turn. Before a quote can be
              shortlisted, the same figures are re-derived on the server; a number that cannot be
              traced is refused there too.
            </p>
          </div>

          {findings.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <p className="text-caption font-semibold text-ink-subtle">Notes</p>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-footnote text-ink-muted">
                {findings.map((finding) => (
                  <li key={`${finding.code}-${finding.message}`}>
                    {keepMoneyTogether(finding.message)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-footnote text-ink-subtle">
            Medical figures come from published scheme rate cards; insurance and credit figures are
            indicative and are not live quotes from the named provider. A shortlisted quote still
            needs underwriting, and credit needs an NCA affordability assessment.
          </p>
        </div>
      </Sheet>
    </>
  );
}
