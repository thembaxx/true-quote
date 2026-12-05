"use client";

import { useState } from "react";
import {
  CheckCircle,
  DownloadSimple,
  PhoneCall,
  SealCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import type { LockedQuote } from "@/components/quote-context";
import { Receipt } from "@/components/receipt/Receipt";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { Sheet } from "@/components/ui/Sheet";
import { Toggle } from "@/components/ui/Toggle";
import { formatZar } from "@/lib/engine/money";
import { ease } from "@/lib/motion";

const CATEGORY_LABEL = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal credit",
} as const;

interface BoundCover {
  reference: string;
  at: string;
}

/**
 * The pause before anything is recorded. Three bands, one action each: read
 * the quote and its catch, save a dated summary, or ask for a callback. The
 * reference is issued by the server, never by this page.
 */
export function LockQuoteSheet({
  quote,
  open,
  onClose,
}: {
  quote: LockedQuote | null;
  open: boolean;
  onClose: () => void;
}) {
  const [consent, setConsent] = useState(false);
  const [requested, setRequested] = useState(false);
  const [bound, setBound] = useState<BoundCover | null>(null);
  const [binding, setBinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (!quote) return null;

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

  const bind = async () => {
    if (bound || binding) return;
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
    <Sheet open={open} onClose={onClose} title="Lock quote" snap="tall">
      <div className="flex flex-col gap-4 pb-1">
        <header className="flex flex-col gap-2">
          <p className="font-mono text-micro uppercase text-ink-subtle">{CATEGORY_LABEL[quote.category]}</p>
          <h2 className="text-title-2 font-semibold text-ink">{quote.name}</h2>
          <p className="text-callout text-ink-muted">{quote.provider}</p>
        </header>

        <div className="flex flex-wrap items-end justify-between gap-3 border-y border-line py-3.5">
          <Figure value={formatZar(quote.monthlyZar)} size="figure" post="/ month · indicative" />
          <Button variant="ghost" size="sm" onClick={() => void download()} loading={downloading} icon={<DownloadSimple aria-hidden className="size-4" />}>
            {downloaded ? "Download again" : "Download schedule"}
          </Button>
        </div>

        {quote.finePrintCatch && <Callout tone="catch">{quote.finePrintCatch}</Callout>}

        {quote.riskLabel && typeof quote.riskZar === "number" && quote.riskZar > 0 && (
          <div className="flex items-baseline justify-between gap-4 rounded-input border border-line px-3.5 py-3">
            <span className="text-footnote text-ink-muted">{quote.riskLabel}</span>
            <span className="figure text-callout text-warn">{formatZar(quote.riskZar)}</span>
          </div>
        )}

        <section aria-labelledby="save-record" className="flex flex-col gap-2.5 rounded-card border border-line bg-canvas-deep/30 p-3.5">
          <div>
            <h3 id="save-record" className="text-title-3 font-semibold text-ink">Save a dated summary</h3>
            <p className="mt-1 text-footnote leading-relaxed text-ink-muted">
              A reference and a PDF, dated today. No contact details, nothing sent to a broker.
            </p>
          </div>

          {bound ? (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: ease.out }}>
              <Receipt
                reference={bound.reference}
                issuedAt={bound.at}
                note="This records the comparison you saw. Underwriting and final acceptance still sit with the provider."
                stamped
              />
            </motion.div>
          ) : (
            <>
              <Button
                onClick={() => void bind()}
                loading={binding}
                fullWidth
                icon={<SealCheck aria-hidden className="size-4" />}
              >
                {binding ? "Saving record" : "Save dated summary"}
              </Button>
              {error && (
                <p role="alert" className="flex items-start gap-1.5 text-footnote text-warn">
                  <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0" weight="fill" />
                  {error}
                </p>
              )}
            </>
          )}

          {downloadError && (
            <p role="alert" className="text-footnote text-warn">{downloadError}</p>
          )}
        </section>

        <section aria-labelledby="callback" className="flex flex-col gap-2.5 rounded-card border border-line p-3.5">
          <div className="flex items-start gap-2.5">
            <PhoneCall aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <div>
              <h3 id="callback" className="text-title-3 font-semibold text-ink">One callback, only if you ask</h3>
              <p className="mt-1 text-footnote leading-relaxed text-ink-muted">
                Off by default. Turning it on shares this comparison with one licensed FSP or NCR-registered provider.
              </p>
            </div>
          </div>

          <Toggle
            checked={consent}
            onChange={(next) => {
              setConsent(next);
              if (!next) setRequested(false);
            }}
            label="I want one callback"
            description="You can withdraw consent at any time."
            trailing={consent ? "On" : "Off"}
          />

          <AnimatePresence initial={false}>
            {consent && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: ease.out }}
                className="flex flex-col gap-2"
              >
                {requested ? (
                  <p role="status" className="flex items-center gap-1.5 text-footnote text-verify">
                    <CheckCircle aria-hidden className="size-4" weight="fill" />
                    Consent recorded for one callback. No further contact unless you ask.
                  </p>
                ) : (
                  <Button variant="secondary" fullWidth onClick={() => setRequested(true)}>
                    Request one callback
                  </Button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <p className="flex items-start gap-1.5 border-t border-line pt-3 text-caption leading-relaxed text-ink-subtle">
          <SealCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
          Indicative 2025 rate tables. Underwriting and final acceptance sit with the provider; credit needs an NCA affordability assessment.
        </p>
      </div>
    </Sheet>
  );
}
