"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  CheckCircle,
  CircleNotch,
  Copy,
  DownloadSimple,
  PhoneCall,
  PhoneX,
  SealCheck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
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
  const [downloaded, setDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, []);

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const { downloadQuoteSchedule } = await import("@/lib/quote-pdf");
      await downloadQuoteSchedule({ quote, bound });
      setDownloaded(true);
    } catch {
      setDownloadError("The PDF schedule could not be generated on this device. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  const copyReference = async () => {
    if (!bound) return;
    try {
      await navigator.clipboard.writeText(bound.reference);
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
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
      // The bind button leaves the DOM, so hand focus back to the sheet rather than lose it.
      (document.querySelector('[role="dialog"]') as HTMLElement | null)?.focus();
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
          <p className="eyebrow flex items-center gap-2 text-accent">
            <span aria-hidden className="h-px w-3 bg-accent/50" />
            Lock quote &middot; {CATEGORY_LABEL[quote.category]}
          </p>
          <h2 id={titleId} className="mt-1.5 text-[1.4rem] font-semibold tracking-[-0.035em] text-ink">
            {quote.name}
          </h2>
          <p className="mt-0.5 text-control text-ink-muted">{quote.provider}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-[background-color,color,transform] duration-150 ease-ui hover:bg-muted hover:text-ink active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line/80 pb-4">
        <p className="figure text-figure text-ink">{formatZar(quote.monthlyZar)}</p>
        <p className="eyebrow text-ink-subtle">/ month &middot; indicative</p>
        <button
          type="button"
          onClick={() => void download()}
          disabled={downloading}
          aria-busy={downloading}
          className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-control text-ink-muted transition-colors duration-150 ease-ui hover:bg-accent/[0.05] hover:text-accent focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-progress disabled:opacity-70"
        >
          <span className="relative grid size-4 place-items-center" aria-hidden>
            <motion.span
              animate={{ opacity: downloaded || downloading ? 0 : 1, scale: downloaded ? 0.5 : 1 }}
              transition={{ duration: 0.16 }}
              className="absolute"
            >
              <DownloadSimple className="size-4" />
            </motion.span>
            <motion.span
              animate={{ opacity: downloaded && !downloading ? 1 : 0, scale: downloaded ? 1 : 0.5 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className="absolute"
            >
              <Check className="size-4" weight="bold" />
            </motion.span>
            <motion.span
              animate={{ opacity: downloading ? 1 : 0, rotate: downloading ? 360 : 0 }}
              transition={
                downloading
                  ? { rotate: { repeat: Infinity, duration: 0.9, ease: "linear" } }
                  : { duration: 0.16 }
              }
              className="absolute"
            >
              <CircleNotch className="size-4" weight="bold" />
            </motion.span>
          </span>
          {downloading
            ? "Preparing schedule"
            : downloaded
              ? "Download updated schedule"
              : "Download PDF schedule"}
        </button>
        <span role="status" className="sr-only">
          {downloading
            ? "Preparing PDF schedule"
            : downloaded
              ? "PDF schedule downloaded"
              : ""}
        </span>
      </div>

      {downloadError && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-caption text-warn">
          <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0" weight="fill" />
          <span>{downloadError}</span>
        </p>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-canvas-deep/50 p-4">
        <p className="flex items-center gap-2 text-control font-medium text-ink">
          <PhoneX className="size-4 shrink-0 text-accent" aria-hidden />
          No phone number needed. We share nothing without your consent.
        </p>

        <label className="group/consent mt-2 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl py-1 text-control leading-relaxed text-ink-muted focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              setRequested(false);
            }}
            className="peer sr-only"
          />
          <motion.span
            aria-hidden
            animate={{ backgroundColor: consent ? "var(--color-accent)" : "var(--color-surface)" }}
            transition={{ duration: 0.15 }}
            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-[5px] border transition-colors duration-150 group-hover/consent:border-ink-subtle/70 ${
              consent ? "border-accent text-on-accent" : "border-line text-transparent"
            }`}
          >
            <svg viewBox="0 0 20 20" fill="none" className="size-3.5">
              <motion.path
                d="M4.5 10.4l3.3 3.3 7.7-7.5"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={{ pathLength: consent ? 1 : 0 }}
                transition={{ duration: 0.2, ease: EASE }}
              />
            </svg>
          </motion.span>
          <span>
            Send me one callback from a licensed FSP or NCR-registered credit provider. I can withdraw consent at any time.
          </span>
        </label>

        <PressButton
          variant={requested ? "secondary" : "outline"}
          disabled={!consent}
          onClick={() => setRequested(true)}
          fullWidth
          className="mt-3"
        >
          {requested ? (
            <CheckCircle weight="fill" aria-hidden className="size-4 text-accent" />
          ) : (
            <PhoneCall aria-hidden className="size-4" />
          )}
          {requested ? "Callback requested" : "Request one callback"}
        </PressButton>

        <AnimatePresence initial={false}>
          {requested && (
            <motion.p
              key="done"
              role="status"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="mt-3 flex items-start gap-2 text-control text-verify"
            >
              <CheckCircle weight="fill" aria-hidden className="mt-px size-4 shrink-0" />
              Consent recorded for one callback. No further contact unless you ask.
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <section aria-label="Bind cover" className="mt-3 rounded-2xl border border-line p-4">
        <p className="eyebrow text-ink-subtle">Bind cover</p>

        <AnimatePresence mode="wait" initial={false}>
          {bound ? (
            <motion.div
              key="bound"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="mt-2"
            >
              <div className="flex items-center gap-3">
                <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
                  <motion.span
                    initial={{ scale: 0.6, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 440, damping: 24, delay: 0.05 }}
                  >
                    <SealCheck weight="fill" aria-hidden className="size-5" />
                  </motion.span>
                  <motion.span
                    aria-hidden
                    initial={{ scale: 1, opacity: 0.5 }}
                    animate={{ scale: 1.9, opacity: 0 }}
                    transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
                    className="absolute inset-0 rounded-full border border-accent/50"
                  />
                </span>
                <div>
                  <p role="status" className="text-control font-semibold text-ink">
                    Cover bound
                  </p>
                  <p className="text-control text-ink-muted">Reference issued {formatDate(bound.at)}.</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 rounded-control border border-line bg-surface/70 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="eyebrow text-ink-subtle">Policy reference</p>
                  <p className="figure mt-0.5 truncate text-control tracking-[0.04em] text-ink">
                    {bound.reference}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyReference()}
                  aria-label={copied ? "Policy reference copied" : "Copy policy reference"}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-meta text-ink-muted transition-[border-color,color,background-color] duration-150 ease-ui hover:border-accent/40 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="relative grid size-3.5 place-items-center" aria-hidden>
                    <motion.span
                      animate={{ opacity: copied ? 0 : 1, scale: copied ? 0.5 : 1 }}
                      transition={{ duration: 0.14 }}
                      className="absolute"
                    >
                      <Copy className="size-3.5" />
                    </motion.span>
                    <motion.span
                      animate={{ opacity: copied ? 1 : 0, scale: copied ? 1 : 0.5 }}
                      transition={{ type: "spring", stiffness: 520, damping: 26 }}
                      className="absolute"
                    >
                      <Check className="size-3.5" weight="bold" />
                    </motion.span>
                  </span>
                  {copied ? "Copied" : "Copy"}
                </button>
                <span role="status" className="sr-only">
                  {copied ? "Policy reference copied" : ""}
                </span>
              </div>

              <p className="mt-2 text-control text-ink-subtle">
                Binding records your decision against this quote. Underwriting and final acceptance still sit with the provider.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="unbound"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <p className="mt-1 text-control text-ink-muted">
                Bind the quote to a policy reference the server issues for this decision. Underwriting and final acceptance still sit with the provider.
              </p>
              <PressButton
                onClick={bind}
                disabled={!consent || binding}
                fullWidth
                className="mt-3"
              >
                {binding ? (
                  <CircleNotch aria-hidden className="size-4 motion-safe:animate-spin" />
                ) : (
                  <SealCheck aria-hidden className="size-4" />
                )}
                {binding ? "Binding" : "Bind cover"}
              </PressButton>
              {error && (
                <p role="alert" className="mt-2 text-control text-warn">
                  {error}
                </p>
              )}
              {!consent && (
                <p className="mt-2 text-control text-ink-subtle">
                  Binding needs the same consent as a callback.
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </BottomSheet>
  );
}
