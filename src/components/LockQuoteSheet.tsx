"use client";

import { useState } from "react";
import {
  BookmarkSimple,
  Check,
  CheckCircle,
  DownloadSimple,
  MinusCircle,
  PhoneCall,
  SealCheck,
  ShareNetwork,
  WarningCircle,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { IntakeField } from "@/components/intake/IntakeField";
import { RateCardNote } from "@/components/RateCardNote";
import { useQuote, type LockedQuote } from "@/components/quote-context";
import { Receipt } from "@/components/receipt/Receipt";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { Toggle } from "@/components/ui/Toggle";
import { CATEGORY_LABEL, CATEGORY_SOURCE } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import {
  FIELDS,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { spring } from "@/lib/motion";
import { priceScopeNote } from "@/lib/price-scope";
import type { Profile } from "@/lib/profile";
import { providerLockFields } from "@/lib/providers";
import { savedQuoteKey } from "@/lib/saved-quotes";

interface BoundCover {
  reference: string;
  at: string;
  details?: Record<string, string | number | boolean>;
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
  profile,
}: {
  quote: LockedQuote | null;
  open: boolean;
  onClose: () => void;
  /** Reused details the person already set, so the sheet never asks twice. */
  profile: Profile;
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
  const [details, setDetails] = useState<IntakeAnswers>(() => ({
    dateOfBirth: profile.dateOfBirth || undefined,
    monthlyIncome: profile.monthlyIncomeZar || undefined,
    province: profile.location || undefined,
    children: profile.children,
    adults: profile.adults,
    chronicSpend: profile.chronicMonthlyZar || undefined,
    selfEmployed: profile.selfEmployed,
  }));
  const [detailErrors, setDetailErrors] = useState<Partial<Record<FieldId, string>>>({});
  const { saved, saveQuote, unsaveQuote } = useQuote();

  if (!quote) return null;

  const lockFields = providerLockFields(quote.provider);
  const saveKey = savedQuoteKey(quote);
  const isSaved = saved.some((item) => savedQuoteKey(item) === saveKey);

  const setDetail = (id: FieldId, value: IntakeValue) => {
    setDetails((previous) => {
      const next: IntakeAnswers = { ...previous };
      if (value === undefined || value === null || value === "") delete next[id];
      else (next as Record<string, unknown>)[id] = value;
      return next;
    });
    setDetailErrors((previous) => ({ ...previous, [id]: undefined }));
  };

  const providedDetails = (): Record<string, string | number | boolean> => {
    const provided: Record<string, string | number | boolean> = {};
    for (const id of lockFields) {
      const value = details[id];
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") {
        provided[id] = value;
      }
    }
    return provided;
  };

  const share = async () => {
    const summary = `${quote.provider} ${quote.name}: ${formatZar(quote.monthlyZar)} a month (indicative). ${quote.finePrintCatch}`;
    const text = bound ? `True Quote reference ${bound.reference}. ${summary}` : summary;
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

    const errors: Partial<Record<FieldId, string>> = {};
    for (const id of lockFields) {
      const value = details[id];
      if (value === undefined || value === null || value === "") continue;
      const error = validateStep(id, value, details);
      if (error) errors[id] = error.message;
    }
    if (Object.keys(errors).length > 0) {
      setDetailErrors(errors);
      setError("Check the details below before saving.");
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
          details: providedDetails(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        reference?: unknown;
        at?: unknown;
        error?: unknown;
        callbackRequested?: unknown;
        details?: unknown;
      } | null;

      if (
        !response.ok ||
        typeof payload?.reference !== "string" ||
        typeof payload.at !== "number"
      ) {
        setError(
          typeof payload?.error === "string"
            ? payload.error
            : "The server did not record this shortlist. Try again.",
        );
        return;
      }
      setBound({
        reference: payload.reference,
        at: new Date(payload.at).toISOString(),
        details:
          payload.details && typeof payload.details === "object"
            ? (payload.details as Record<string, string | number | boolean>)
            : undefined,
      });
      setCallbackRecorded(payload.callbackRequested === true);
    } catch {
      setError("The server could not be reached, so nothing was bound.");
    } finally {
      setBinding(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Shortlist quote" snap="tall">
      <div className="flex flex-col gap-4 pb-1">
        {/* Link tile header (phase 3): 48px provider tile beside the
            name/provider stack; the catch Callout follows immediately,
            before the figure band. */}
        <header className="flex items-center gap-3.5 rounded-row bg-inset px-4 py-3.5">
          <ProviderTile name={quote.provider} size="lg" />
          <div className="min-w-0">
            <p className="text-caption text-ink-subtle">{CATEGORY_LABEL[quote.category]}</p>
            <h2 className="mt-0.5 font-sans text-title-3 font-semibold tracking-[-0.02em] text-ink">
              {quote.name}
            </h2>
            <p className="mt-0.5 min-w-0 break-words text-callout text-ink-muted">
              {quote.provider}
            </p>
          </div>
        </header>

        {quote.finePrintCatch && <Callout tone="catch">{quote.finePrintCatch}</Callout>}

        <div className="flex flex-col gap-3">
          <dl className="flex flex-col divide-y divide-line/70 rounded-row bg-inset px-4 py-1.5">
            <div className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="text-footnote text-ink-muted">Monthly premium · indicative</dt>
              <dd>
                <Figure value={formatZar(quote.monthlyZar)} size="row" className="text-ink" />
              </dd>
            </div>
            {quote.riskLabel && typeof quote.riskZar === "number" && quote.riskZar > 0 && (
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-footnote text-ink-muted">{quote.riskLabel}</dt>
                <dd>
                  <Figure
                    value={formatZar(quote.riskZar)}
                    size="row"
                    tone="warn"
                    className="justify-end"
                  />
                </dd>
              </div>
            )}
          </dl>
          <p className="px-1 text-caption leading-relaxed text-ink-subtle">
            {priceScopeNote(quote.category).short} · {CATEGORY_SOURCE[quote.category]}
          </p>
          <div className="flex flex-wrap items-center gap-1 px-1">
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={isSaved}
              aria-label={
                isSaved ? "Remove from compare shelf" : "Keep for side-by-side comparison"
              }
              title={isSaved ? "Remove from compare shelf" : "Keep for side-by-side comparison"}
              onClick={() => (isSaved ? unsaveQuote(saveKey) : saveQuote(quote))}
              icon={
                <BookmarkSimple
                  aria-hidden
                  className="size-4"
                  weight={isSaved ? "fill" : "regular"}
                />
              }
            >
              {isSaved ? "Quote kept" : "Keep quote"}
            </Button>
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
          <p role="status" aria-live="polite" className="sr-only">
            {copied ? "Quote summary copied to the clipboard." : ""}
          </p>
        </div>

        <RateCardNote productId={quote.productId} className="px-1" />

        {!bound && lockFields.length > 0 && (
          <section
            aria-labelledby="lock-details"
            className="flex flex-col gap-4 rounded-row bg-inset px-4 py-4"
          >
            <div>
              <h3
                id="lock-details"
                className="font-sans text-[1.25rem] font-semibold tracking-[-0.02em] text-ink"
              >
                A few details {quote.provider} uses
              </h3>
              <p className="mt-1 text-footnote leading-relaxed text-ink-muted">
                Optional. Filled from your saved profile where known, and stored with your summary.
                Nothing here is sent anywhere on its own.
              </p>
            </div>
            {lockFields.map((id) => {
              const helperId = `lock-${id}-helper`;
              const errorId = `lock-${id}-error`;
              const message = detailErrors[id];
              return (
                <div key={id} className="flex flex-col gap-1">
                  <p className="text-callout font-medium text-ink">{FIELDS[id].question}</p>
                  <p id={helperId} className="text-caption leading-relaxed text-ink-muted">
                    {FIELDS[id].helper}
                  </p>
                  <div className="mt-1.5">
                    <IntakeField
                      id={id}
                      value={details[id]}
                      answers={details}
                      onChange={(value) => setDetail(id, value)}
                      describedBy={`${helperId}${message ? ` ${errorId}` : ""}`}
                      invalid={Boolean(message)}
                    />
                  </div>
                  {message && (
                    <p id={errorId} className="mt-1 text-caption text-warn">
                      {message}
                    </p>
                  )}
                </div>
              );
            })}
          </section>
        )}

        <section
          aria-labelledby="save-record"
          className="flex flex-col gap-3 rounded-row bg-inset px-4 py-4"
        >
          <div>
            <h3
              id="save-record"
              className="font-sans text-[1.25rem] font-semibold tracking-[-0.02em] text-ink"
            >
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
                <ol
                  aria-label="How this quote was saved"
                  className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-caption"
                >
                  {["Compared", "Matched", "Saved"].map((label, index) => (
                    <motion.li
                      key={label}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ...spring.gentle, delay: index * 0.09 }}
                      className="flex items-center gap-1.5"
                    >
                      <span
                        aria-hidden
                        className="grid size-5 place-items-center rounded-full bg-accent-fill text-on-accent"
                      >
                        <Check weight="bold" className="size-3" />
                      </span>
                      <span className="font-medium text-ink">{label}</span>
                      {index < 2 && <span aria-hidden className="mx-0.5 h-px w-5 bg-line-strong" />}
                    </motion.li>
                  ))}
                </ol>
                <Receipt
                  reference={bound.reference}
                  issuedAt={bound.at}
                  note={`${callbackRecorded ? "One callback requested with this summary. " : "No callback requested. "}This records the comparison you saw. Underwriting and final acceptance still sit with the provider.`}
                  stamped
                />
                {bound.details && Object.keys(bound.details).length > 0 && (
                  <dl className="mt-3 flex flex-col gap-1.5 rounded-row border border-line/60 bg-shell px-4 py-3.5">
                    {Object.entries(bound.details).map(([id, value]) => (
                      <div key={id} className="flex items-baseline justify-between gap-3">
                        <dt className="text-caption text-ink-subtle">
                          {FIELDS[id as FieldId].label}
                        </dt>
                        <dd className="text-right text-footnote font-medium text-ink">
                          {String(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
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
                  className="h-14"
                  icon={<SealCheck aria-hidden className="size-4" />}
                >
                  {binding ? "Saving record" : "Save dated summary"}
                </Button>
                <p className="text-caption leading-relaxed text-ink-subtle">
                  This records the comparison you saw. It is not an application. Your details are
                  handled as described in the{" "}
                  <Link
                    href="/privacy"
                    className="underline underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/data-usage"
                    className="underline underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Data Usage
                  </Link>
                  .
                </p>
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
            <p role="alert" className="text-footnote text-warn">
              {downloadError}
            </p>
          )}
        </section>

        <section
          aria-labelledby="callback"
          className="flex flex-col gap-3 rounded-row bg-inset px-4 py-4"
        >
          <div className="flex items-start gap-2.5">
            <PhoneCall
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-accent"
              weight="duotone"
            />
            <div>
              <h3
                id="callback"
                className="font-sans text-[1.25rem] font-semibold tracking-[-0.02em] text-ink"
              >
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
              className="flex items-start gap-2 rounded-row border border-line/60 bg-shell px-4 py-3.5 text-footnote leading-relaxed text-ink"
            >
              {callbackRecorded ? (
                <CheckCircle
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-verify"
                  weight="fill"
                />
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
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={spring.gentle}
              >
                <div className="flex flex-col gap-2 rounded-row border border-accent/30 bg-accent-soft/40 px-4 py-3.5">
                  <p className="text-footnote leading-relaxed text-ink">
                    I agree that True Quote may share this comparison with one licensed FSP or
                    NCR-registered provider, and that they may call me once about it. Saving the
                    summary records this request.
                  </p>
                  <p className="text-caption text-ink-muted">
                    You can turn this off again before saving the summary. How a callback request is
                    handled is described in the{" "}
                    <Link
                      href="/privacy"
                      className="underline underline-offset-4 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <p className="flex items-start gap-1.5 px-1 text-caption leading-relaxed text-ink-subtle">
          <SealCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
          Indicative figures where the dataset is indicative — not live provider quotes.
          Underwriting and final acceptance sit with the provider; credit needs an NCA affordability
          assessment.
        </p>
      </div>
    </Sheet>
  );
}
