"use client";

import { useId, useState } from "react";
import { CheckCircle, DownloadSimple, PhoneX, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { BottomSheet } from "@/components/BottomSheet";
import type { LockedQuote } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";

const CATEGORY_LABEL = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal credit",
} as const;

const EASE = [0.32, 0.72, 0, 1] as const;

function buildSummary(q: LockedQuote): string {
  return [
    "ClearCompare SA: quote summary",
    `Category: ${CATEGORY_LABEL[q.category]}`,
    `Provider: ${q.provider}`,
    `Product: ${q.name}`,
    `Indicative monthly amount: ${formatZar(q.monthlyZar)}`,
    "",
    "Indicative only. Final terms come from the provider and the application process.",
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
  ].join("\n");
}

export function LockQuoteModal({
  quote,
  onClose,
}: {
  quote: LockedQuote;
  onClose: () => void;
}) {
  const titleId = useId();
  const [consent, setConsent] = useState(false);
  const [requested, setRequested] = useState(false);

  const download = () => {
    const blob = new Blob([buildSummary(quote)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clearcompare-${quote.productId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <BottomSheet labelledBy={titleId} onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.08em] text-accent">Lock quote</p>
          <h2 id={titleId} className="mt-1 text-heading font-semibold text-ink">
            {quote.name}
          </h2>
          <p className="mt-0.5 text-meta text-ink-subtle">{quote.provider}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-[transform,color] duration-150 ease-ui hover:text-ink active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <p className="mt-5 text-figure font-semibold tabular-nums text-ink">
        {formatZar(quote.monthlyZar)}
        <span className="ml-1.5 text-meta font-normal tracking-normal text-ink-muted">
          / month, indicative
        </span>
      </p>

      <button
        type="button"
        onClick={download}
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-muted px-4 text-control font-semibold transition-[transform,border-color] duration-150 ease-ui hover:border-accent/60 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-accent"
      >
        <DownloadSimple className="size-4" aria-hidden />
        Download summary
      </button>

      <div className="mt-6 rounded-lg border border-line bg-muted/40 p-4">
        <p className="flex items-center gap-2 text-control font-medium text-ink">
          <PhoneX className="size-4 shrink-0 text-accent" aria-hidden />
          No phone number needed. We share nothing without your consent.
        </p>
        <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 text-meta text-ink-muted">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setRequested(false);
            }}
            className="mt-1 size-4 shrink-0 accent-accent"
          />
          <span>
            Send me one callback from a licensed FSP or NCR-registered credit provider. I can withdraw consent at any time.
          </span>
        </label>
        <button
          type="button"
          disabled={!consent}
          onClick={() => setRequested(true)}
          className="mt-3 min-h-11 w-full rounded-lg bg-accent px-4 text-control font-semibold text-on-accent transition-[transform,opacity] duration-150 ease-ui enabled:hover:opacity-90 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {requested ? "Callback requested" : "Request one callback"}
        </button>

        <AnimatePresence initial={false}>
          {requested && (
            <motion.p
              key="done"
              role="status"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="mt-3 flex items-start gap-2 text-meta text-accent"
            >
              <CheckCircle weight="fill" aria-hidden className="mt-px size-4 shrink-0" />
              Consent recorded for one callback. No further contact unless you ask.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </BottomSheet>
  );
}
