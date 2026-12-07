"use client";

import { useState } from "react";
import {
  CheckCircle,
  DownloadSimple,
  MinusCircle,
  PhoneCall,
  SealCheck,
  ShareNetwork,
  WarningCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import type { LockedQuote } from "@/components/quote-context";
import { Receipt } from "@/components/receipt/Receipt";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { ProviderMark } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { Toggle } from "@/components/ui/Toggle";
import { formatZar } from "@/lib/engine/money";
import { spring } from "@/lib/motion";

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
  const [callback, setCallback] = useState(false);
  const [bound, setBound] = useState<BoundCover | null>(null);
  const [callbackRecorded, setCallbackRecorded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [binding, setBinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  if (!quote) return null;

  const share = async () => {
    const text = `${quote.provider} ${quote.name}: ${formatZar(quote.monthlyZar)} a month (indicative). ${quote.finePrintCatch}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "True Quote comparison", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // A dismissed share sheet is not an error; copying is the fallback.
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      } catch {
        setDownloadError("This device did not allow sharing. The PDF schedule is still available.");
      }
    }
  };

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
        body: JSON.stringify({
          action: "confirm",
          decisionId: quote.decisionId,
          consent: true,
          callbackRequested: callback,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { reference?: unknown; at?: unknown; error?: unknown; callbackRequested?: unknown }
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
      setCallbackRecorded(payload.callbackRequested === true);
    } catch {
      setError("The server could not be reached, so nothing was bound.");
    } finally {
      setBinding(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Lock quote" snap="tall">
      <div className="flex flex-col gap-4 pb-1">
        <header className="flex flex-col gap-1">
          <p className="font-mono text-micro text-ink-subtle">{CATEGORY_LABEL[quote.category]}</p>
          <h2 className="text-title-2 font-semibold tracking-[-0.02em] text-ink">{quote.name}</h2>
          <p className="flex min-w-0 items-center gap-2 text-callout text-ink-muted">
            <ProviderMark name={quote.provider} className="size-5" />
            <span className="truncate">{quote.provider}</span>
          </p>
        </header>

        <div className="flex flex-wrap items-end justify-between gap-3 border-y border-line py-3.5">
          <Figure value={formatZar(quote.monthlyZar)} size="figure" post="/ month · indicative" />
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void share()}
              icon={<ShareNetwork aria-hidden className="size-4" />}
            >
              {copied ? "Copied" : "Share"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void download()}
              loading={downloading}
              icon={<DownloadSimple aria-hidden className="size-4" />}
            >
              {downloaded ? "Download again" : "Download schedule"}
            </Button>
          </div>
        </div>

        {quote.finePrintCatch && <Callout tone="catch">{quote.finePrintCatch}</Callout>}

        {quote.riskLabel && typeof quote.riskZar === "number" && quote.riskZar > 0 && (
          <div className="flex items-baseline justify-between gap-4 border-y border-line py-3">
            <span className="text-footnote text-ink-muted">{quote.riskLabel}</span>
            <span className="figure text-callout text-warn">{formatZar(quote.riskZar)}</span>
          </div>
        )}

        <section aria-labelledby="save-record" className="flex flex-col gap-3 border-t border-line pt-5">
          <div>
            <h3 id="save-record" className="font-sans text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
              Save a dated summary
            </h3>
            <p className="mt-1 text-footnote leading-relaxed text-ink-muted">
              {bound
                ? callbackRecorded
                  ? "A reference and a PDF, dated today. Your callback request is stored with it."
                  : "A reference and a PDF, dated today. Nothing was sent to a broker."
                : "A reference and a PDF, dated today. No contact details; nothing is sent to a broker unless you ask for a callback."}
            </p>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {bound ? (
              <motion.div
                key="receipt"
                initial={{ opacity: 0, y: 8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={spring.gentle}
              >
                <Receipt
                  reference={bound.reference}
                  issuedAt={bound.at}
                  note={`${callbackRecorded ? "One callback requested with this summary. " : "No callback requested. "}This records the comparison you saw. Underwriting and final acceptance still sit with the provider.`}
                  stamped
                />
              </motion.div>
            ) : (
              <motion.div
                key="bind-action"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={spring.gentle}
                className="flex flex-col gap-2.5"
              >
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
              </motion.div>
            )}
          </AnimatePresence>

          {downloadError && (
            <p role="alert" className="text-footnote text-warn">{downloadError}</p>
          )}
        </section>

        <section aria-labelledby="callback" className="flex flex-col gap-3 border-t border-line pt-5">
          <div className="flex items-start gap-2.5">
            <PhoneCall aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" weight="duotone" />
            <div>
              <h3 id="callback" className="font-sans text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
                One callback, only if you ask
              </h3>
              <p className="mt-1 text-footnote leading-relaxed text-ink-muted">
                {bound
                  ? "This choice is stored with the dated summary and cannot be changed after saving."
                  : "Off by default. Turning it on shares this comparison with one licensed FSP or NCR-registered provider."}
              </p>
            </div>
          </div>

          {bound ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-[10px] border border-line bg-muted/40 p-3 text-footnote leading-relaxed text-ink"
            >
              {callbackRecorded ? (
                <CheckCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-verify" weight="fill" />
              ) : (
                <MinusCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
              )}
              <span>
                <span className="font-semibold">
                  {callbackRecorded ? "Callback requested. " : "No callback requested. "}
                </span>
                {callbackRecorded
                  ? "One provider may call you once."
                  : "Nothing was sent to a provider."}
              </span>
            </p>
          ) : (
            <Toggle
              checked={callback}
              onChange={setCallback}
              label="I want one callback"
              description="Off by default. Saving the summary records this choice."
              trailing={callback ? "On" : "Off"}
            />
          )}

          <AnimatePresence initial={false}>
            {callback && !bound && (
              <motion.div
                initial={{ opacity: 0, y: -4, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -4, height: 0 }}
                transition={spring.gentle}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-2 rounded-[10px] border border-accent/30 bg-accent-soft/40 p-3.5">
                  <p className="text-footnote leading-relaxed text-ink">
                    I agree that True Quote may share this comparison with one licensed FSP or
                    NCR-registered provider, and that they may call me once about it. Saving the
                    summary records this request.
                  </p>
                  <p className="text-caption text-ink-muted">
                    You can turn this off again before saving the summary.
                  </p>
                </div>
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
