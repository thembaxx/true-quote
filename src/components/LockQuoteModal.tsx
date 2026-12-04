"use client";

import { useId, useState } from "react";
import { CheckCircle, DownloadSimple, PhoneX, SealCheck, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { BottomSheet } from "@/components/BottomSheet";
import type { LockedQuote } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import { PressButton } from "@/components/ui/PressButton";

const CATEGORY_LABEL = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal credit",
} as const;

const EASE = [0.32, 0.72, 0, 1] as const;

interface BoundCover {
  reference: string;
  at: string;
}

function buildSummary(q: LockedQuote, bound: BoundCover | null): string {
  return [
    "ClearCompare SA: quote summary",
    `Category: ${CATEGORY_LABEL[q.category]}`,
    `Provider: ${q.provider}`,
    `Product: ${q.name}`,
    `Indicative monthly amount: ${formatZar(q.monthlyZar)}`,
    ...(bound
      ? ["", `Policy reference: ${bound.reference}`, `Cover bound: ${bound.at.slice(0, 10)}`]
      : []),
    "",
    "Indicative only. Final terms come from the provider and the application process.",
    `Generated: ${new Date().toISOString().slice(0, 10)}`,
  ].join("\n");
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * The human side of the pause: the quote has already been proposed and checked against
 * the rate table. Binding is a second, explicit call so consent and the reference are
 * issued by the server, never by this page.
 */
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
  const [bound, setBound] = useState<BoundCover | null>(null);
  const [binding, setBinding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([buildSummary(quote, bound)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clearcompare-${quote.productId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bind = async () => {
    if (!consent || bound || binding) return;
    if (!quote.decisionId) {
      setError("This quote was not proposed to the server, so it cannot be bound. Lock it again.");
      return;
    }

    setBinding(true);
    setError(null);
    try {
      const response = await fetch("/api/decision", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "confirm", decisionId: quote.decisionId, consent: true }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { reference?: unknown; at?: unknown; error?: unknown }
        | null;

      if (!response.ok || typeof payload?.reference !== "string") {
        setError(
          typeof payload?.error === "string"
            ? payload.error
            : "The server did not bind this quote. Try again.",
        );
        return;
      }
      setBound({
        reference: payload.reference,
        at: new Date(typeof payload.at === "number" ? payload.at : Date.now()).toISOString(),
      });
    } catch {
      setError("The server could not be reached, so nothing was bound.");
    } finally {
      setBinding(false);
    }
  };

  return (
    <BottomSheet labelledBy={titleId} onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-accent">Lock quote</p>
          <h2 id={titleId} className="mt-1.5 font-serif text-heading text-ink">
            {quote.name}
          </h2>
          <p className="mt-0.5 text-meta text-ink-muted">{quote.provider}</p>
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

      <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="figure text-figure text-ink">{formatZar(quote.monthlyZar)}</p>
        <p className="eyebrow text-ink-subtle">/ month · indicative</p>
      </div>

      <button
        type="button"
        onClick={download}
        className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-meta text-ink-muted underline decoration-line decoration-1 underline-offset-4 transition-colors duration-150 ease-ui hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-accent"
      >
        <DownloadSimple className="size-4" aria-hidden />
        Download summary
      </button>

      <div className="mt-6 border border-line bg-muted/50 p-4">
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
          disabled={!consent || Boolean(bound)}
          onClick={() => setRequested(true)}
          className="mt-3 min-h-11 w-full rounded-md bg-accent px-4 text-control font-semibold text-on-accent transition-[transform,opacity] duration-150 ease-ui enabled:hover:opacity-90 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {requested || bound ? "Callback requested" : "Request one callback"}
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

      <section aria-label="Bind cover" className="mt-3 border border-line p-4">
        <p className="eyebrow text-ink-subtle">Bind cover</p>

        {bound ? (
          <div className="mt-2">
            <p role="status" className="flex items-center gap-2 text-control font-semibold text-ink">
              <SealCheck weight="fill" aria-hidden className="size-4 text-accent" />
              Cover bound
            </p>
            <p className="mt-1 text-meta text-ink-muted">
              Policy reference <span className="figure text-control tracking-[0.04em] text-ink">{bound.reference}</span>,
              effective {formatDate(bound.at)}.
            </p>
            <p className="mt-2 text-meta text-ink-subtle">
              Binding records your decision against this quote. Underwriting and final acceptance still sit with the provider.
            </p>
          </div>
        ) : (
          <>
            <p className="mt-1 text-meta text-ink-muted">
              Bind the quote to a policy reference the server issues for this decision. Underwriting and final acceptance still sit with the provider.
            </p>
            <PressButton
              onClick={bind}
              disabled={!consent || binding}
              fullWidth
              className="mt-3"
            >
              <SealCheck aria-hidden className="size-4" />
              {binding ? "Binding" : "Bind cover"}
            </PressButton>
            {error && (
              <p role="alert" className="mt-2 text-meta text-warn">
                {error}
              </p>
            )}
            {!consent && (
              <p className="mt-2 text-meta text-ink-subtle">
                Binding needs the same consent as a callback.
              </p>
            )}
          </>
        )}
      </section>
    </BottomSheet>
  );
}
