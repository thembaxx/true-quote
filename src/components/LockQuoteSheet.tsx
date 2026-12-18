"use client";

import { useState, useSyncExternalStore } from "react";
import {
  BookmarkSimple,
  CaretDown,
  Check,
  CheckCircle,
  DownloadSimple,
  MinusCircle,
  PhoneCall,
  SealCheck,
  ShareNetwork,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { IntakeField } from "@/components/intake/IntakeField";
import { RateCardNote } from "@/components/RateCardNote";
import { useQuote, type LockedQuote } from "@/components/quote-context";
import { Receipt } from "@/components/receipt/Receipt";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Checkbox } from "@/components/ui/Checkbox";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { productLabel, productSource } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import {
  FIELDS,
  validateStep,
  type FieldId,
  type IntakeAnswers,
  type IntakeValue,
} from "@/lib/intake";
import { duration, ease, press, spring, staggerDelay } from "@/lib/motion";
import { priceScopeNote } from "@/lib/price-scope";
import { BET_WHATSAPP } from "@/lib/bets";
import { buildShareText, buildWhatsAppShareUrl } from "@/lib/quote-text";
import type { Profile } from "@/lib/profile";
import { providerLockFields } from "@/lib/providers";
import { savedQuoteKey } from "@/lib/saved-quotes";
import { readLiveDraft, usePersistLiveDraft } from "@/components/live/useLiveDraft";

interface BoundCover {
  reference: string;
  at: string;
  details?: Record<string, string | number | boolean>;
}

/**
 * The pause before anything is recorded: read the quote and its catch,
 * optionally add provider details, choose whether to ask for a callback,
 * then save a dated summary. The reference is issued by the server, never
 * by this page.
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
  const reduceMotion = useReducedMotion();
  const blurMask = reduceMotion ? "blur(0px)" : "blur(2px)";
  // Session draft keyed by product (a reopen proposes a fresh decisionId, so
  // the decision cannot key it): closing the sheet mid-fill keeps the details
  // and the callback choice for the next open in this tab, instead of losing
  // the final step's work. A successful save clears it below.
  const lockDraftKey = quote ? `truequote.lock.${quote.productId}` : null;
  // The share URL names the deployed origin; rendered empty on the server and
  // first client paint, filled from the browser after mount, so hydration matches.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [lockDraft] = useState(() => readLiveDraft(lockDraftKey));
  const [callback, setCallback] = useState(lockDraft?.callback === true);
  const [bound, setBound] = useState<BoundCover | null>(null);
  const [callbackRecorded, setCallbackRecorded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [binding, setBinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  /** Optional provider details stay collapsed unless the profile already filled some. */
  const [detailsOpen, setDetailsOpen] = useState(() => {
    if (typeof lockDraft?.detailsOpen === "boolean") return lockDraft.detailsOpen;
    if (!quote) return false;
    const preset: Partial<Record<FieldId, boolean>> = {
      dateOfBirth: Boolean(profile.dateOfBirth),
      monthlyIncome: Boolean(profile.monthlyIncomeZar),
      province: Boolean(profile.location),
      children: (profile.children ?? 0) > 0,
      adults: (profile.adults ?? 1) > 1,
      chronicSpend: Boolean(profile.chronicMonthlyZar),
      selfEmployed: profile.selfEmployed === true,
    };
    return providerLockFields(quote.provider).some((id) => preset[id]);
  });
  // Fields mount on first expand only (see DeskMenu): opening this sheet
  // should not pay for every provider field before the person asks.
  const [detailsMounted, setDetailsMounted] = useState(detailsOpen);
  const [details, setDetails] = useState<IntakeAnswers>(() => ({
    dateOfBirth: profile.dateOfBirth || undefined,
    monthlyIncome: profile.monthlyIncomeZar || undefined,
    province: profile.location || undefined,
    children: profile.children,
    adults: profile.adults,
    chronicSpend: profile.chronicMonthlyZar || undefined,
    selfEmployed: profile.selfEmployed,
    // A draft from an interrupted earlier open wins over the profile seed:
    // it is the person's most recent edit in this tab.
    ...(lockDraft?.details &&
    typeof lockDraft.details === "object" &&
    !Array.isArray(lockDraft.details)
      ? (lockDraft.details as IntakeAnswers)
      : {}),
  }));
  const [detailErrors, setDetailErrors] = useState<Partial<Record<FieldId, string>>>({});
  const { saved, saveQuote, unsaveQuote } = useQuote();
  // Persist only after the first edit, so a mount-time snapshot of the
  // profile-seeded values can never resurrect over a newer profile later.
  const [lockTouched, setLockTouched] = useState(false);
  const clearLockDraft = usePersistLiveDraft(lockTouched ? lockDraftKey : null, {
    callback,
    detailsOpen,
    details,
  });

  if (!quote) return null;

  const lockFields = providerLockFields(quote.provider);
  const saveKey = savedQuoteKey(quote);
  const isSaved = saved.some((item) => savedQuoteKey(item) === saveKey);

  const setDetail = (id: FieldId, value: IntakeValue) => {
    setLockTouched(true);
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
    const text = buildShareText({ quote, bound });
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "QuoteDesk comparison", text });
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
      setError("Check the highlighted details before saving.");
      setDetailsMounted(true);
      setDetailsOpen(true);
      const first = lockFields.find((id) => errors[id]);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const container = first ? document.querySelector(`[data-field="${first}"]`) : null;
          container?.querySelector<HTMLElement>("input, button")?.focus();
        });
      });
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
      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as {
          error?: unknown;
        } | null;
        setError(
          typeof errorPayload?.error === "string"
            ? errorPayload.error
            : "The server did not record this shortlist. Try again.",
        );
        return;
      }
      const payload = (await response.json().catch(() => null)) as {
        reference?: unknown;
        at?: unknown;
        error?: unknown;
        callbackRequested?: unknown;
        details?: unknown;
      } | null;

      if (typeof payload?.reference !== "string" || typeof payload.at !== "number") {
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
      // The choice is recorded now: clear the draft inputs so a later reopen
      // starts from the profile again, never replaying a spent consent. The
      // bound receipt above keeps its own recorded copy. The stored draft is
      // removed explicitly too, cancelling any pending write: with an
      // untouched restored draft the persist key is null, so local resets
      // alone would leave the spent consent on disk to replay next open.
      clearLockDraft();
      if (lockDraftKey) {
        try {
          window.sessionStorage.removeItem(lockDraftKey);
        } catch {
          // A refused store only costs the stale draft this visit.
        }
      }
      setCallback(false);
      setDetails({});
      setDetailsMounted(false);
      setDetailsOpen(false);
      // The Save button unmounts with the footer on success, which would
      // drop focus on the sheet container while the receipt renders below
      // the fold. Move focus to the save section heading (scrolling it into
      // view) so the confirmation is where the reader lands.
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.getElementById("save-record")?.focus();
        });
      });
    } catch {
      setError("The server could not be reached, so nothing was bound.");
    } finally {
      setBinding(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Review your offer"
      snap="tall"
      footer={
        bound ? undefined : (
          <div className="flex flex-col gap-2">
            <p id="lock-save-recap" className="text-footnote text-ink-muted">
              Saving records:{" "}
              {callback ? `one callback request to ${quote.provider}.` : "no callback."}
            </p>
            <Button
              onClick={() => void bind()}
              loading={binding}
              fullWidth
              className="h-12 rounded-full !bg-[#0A3361] !text-white shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)] hover:!bg-[#0A3361]/90"
              icon={<SealCheck aria-hidden className="size-4" />}
              aria-describedby="lock-save-recap"
            >
              {binding
                ? "Saving record"
                : callback
                  ? "Save dated summary · request 1 callback"
                  : "Save dated summary · no callback"}
            </Button>
            {error && (
              <p role="alert" className="flex items-start gap-1.5 text-footnote text-warn">
                <WarningCircle aria-hidden className="mt-px size-3.5 shrink-0" weight="fill" />
                {error}
              </p>
            )}
          </div>
        )
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        {/* Link tile header (phase 3): 48px provider tile beside the
            name/provider stack; the catch Callout follows immediately,
            before the figure band. */}
        <header className="flex items-center gap-3.5">
          <ProviderTile name={quote.provider} size="lg" />
          <div className="min-w-0">
            <p className="text-caption text-ink-subtle">
              {productLabel(quote.category, quote.productId)}
            </p>
            <h2 className="mt-1 font-sans text-title-3 font-bold text-ink">{quote.name}</h2>
            <p className="mt-1 min-w-0 break-words text-callout text-ink-muted">{quote.provider}</p>
          </div>
        </header>

        {quote.finePrintCatch && <Callout tone="catch">{quote.finePrintCatch}</Callout>}

        <div className="flex flex-col gap-3">
          <dl className="flex flex-col divide-y divide-line border-y border-line">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
              <dt className="text-footnote text-ink-muted">
                {quote.category === "credit" ? "Monthly amount" : "Monthly premium"} · indicative
              </dt>
              <dd>
                <Figure value={formatZar(quote.monthlyZar)} size="row" className="text-ink" />
              </dd>
            </div>
            {quote.riskLabel && typeof quote.riskZar === "number" && quote.riskZar > 0 && (
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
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
          <p className="px-1 text-footnote text-ink-subtle">
            {priceScopeNote(quote.category).short} ·{" "}
            {productSource(quote.category, quote.productId)}
          </p>
          <div className="flex flex-wrap items-center gap-2 px-1">
            <Button
              variant="secondary"
              size="sm"
              aria-pressed={isSaved}
              aria-label={
                isSaved ? "Remove from compare shelf" : "Keep for side-by-side comparison"
              }
              title={isSaved ? "Remove from compare shelf" : "Keep for side-by-side comparison"}
              onClick={() => (isSaved ? unsaveQuote(saveKey) : saveQuote(quote))}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={isSaved ? "kept" : "keep"}
                  initial={{ opacity: 0, filter: blurMask }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: blurMask }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="inline-flex items-center gap-1.5"
                >
                  <BookmarkSimple
                    aria-hidden
                    className="size-4"
                    weight={isSaved ? "fill" : "regular"}
                  />
                  {isSaved ? "Kept for compare" : "Keep for compare"}
                </motion.span>
              </AnimatePresence>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void share()}
              icon={<ShareNetwork aria-hidden className="size-4" />}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={copied ? "copied" : "share"}
                  initial={{ opacity: 0, filter: blurMask }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: blurMask }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                >
                  {copied ? "Copied" : "Share"}
                </motion.span>
              </AnimatePresence>
            </Button>
            {BET_WHATSAPP && (
              <a
                href={buildWhatsAppShareUrl({ quote, bound }, origin)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Share on WhatsApp"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-ink bg-surface px-4 text-footnote font-medium text-ink transition-[background-color,border-color,color] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <WhatsappLogo aria-hidden className="size-4" />
                <span>WhatsApp</span>
              </a>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void download()}
              loading={downloading}
              icon={<DownloadSimple aria-hidden className="size-4" />}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={downloaded ? "again" : "schedule"}
                  initial={{ opacity: 0, filter: blurMask }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: blurMask }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                >
                  {downloaded ? "Download again" : "Download schedule"}
                </motion.span>
              </AnimatePresence>
            </Button>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {copied ? "Quote summary copied to the clipboard." : ""}
          </p>
        </div>

        <RateCardNote productId={quote.productId} className="px-1" />

        {bound && (
          <button
            type="button"
            className="mt-1 min-h-11 text-callout font-medium text-accent"
            onClick={() => {
              setBound(null);
              setCallbackRecorded(false);
            }}
          >
            Edit &amp; re-save
          </button>
        )}

        {!bound && lockFields.length > 0 && (
          <section
            aria-labelledby="lock-details"
            className="flex flex-col gap-4 border-t border-line pt-4"
          >
            <div>
              <h3 id="lock-details" className="font-sans text-title-3 font-bold text-ink">
                A few details {quote.provider} uses
              </h3>
              <motion.button
                type="button"
                onClick={() => {
                  setLockTouched(true);
                  setDetailsMounted(true);
                  setDetailsOpen((value) => !value);
                }}
                aria-expanded={detailsOpen}
                aria-controls="lock-details-fields"
                whileTap={press}
                transition={spring.snappy}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-1 text-footnote font-semibold text-accent transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {detailsOpen ? "Hide details" : "Add details (optional)"}
                <CaretDown
                  aria-hidden
                  className={`size-4 transition-transform duration-short ease-ui ${detailsOpen ? "rotate-180" : ""}`}
                  weight="bold"
                />
              </motion.button>
            </div>
            <div
              id="lock-details-fields"
              className="reveal"
              data-open={detailsOpen}
              inert={!detailsOpen}
            >
              <div>
                {detailsMounted && (
                  <div className="flex flex-col gap-4 pt-1">
                    {lockFields.map((id) => {
                      const helperId = `lock-${id}-helper`;
                      const errorId = `lock-${id}-error`;
                      const message = detailErrors[id];
                      return (
                        <div key={id} data-field={id} className="flex flex-col gap-1">
                          <p className="text-callout font-medium text-ink">{FIELDS[id].question}</p>
                          <p id={helperId} className="text-footnote text-ink-muted">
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
                            <p id={errorId} className="mt-1 text-footnote text-warn">
                              {message}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        <section
          aria-labelledby="save-record"
          className="flex flex-col gap-3 border-t border-line pt-4"
        >
          <div>
            <h3
              id="save-record"
              tabIndex={-1}
              className="font-sans text-title-3 font-bold text-ink outline-none"
            >
              Save a dated summary
            </h3>
            <p className="mt-1 text-footnote text-ink-muted">
              {bound
                ? callbackRecorded
                  ? "A reference and a PDF, dated today. Your callback request is stored with it."
                  : "A reference and a PDF, dated today. Nothing was sent to a broker."
                : "A reference and a PDF, dated today. No contact details; nothing is sent to a broker unless you ask for a callback."}
            </p>
          </div>

          <AnimatePresence mode="popLayout" initial={false}>
            {bound ? (
              <motion.div
                key="receipt"
                initial={{ opacity: 0, y: 8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, transition: spring.snappy }}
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
                      transition={{ ...spring.gentle, delay: staggerDelay(index) }}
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
                  <dl className="mt-3 flex flex-col gap-1.5 rounded-row border border-line bg-shell px-4 py-3.5">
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
                <p className="text-footnote text-ink-subtle">
                  This records the comparison you saw. It is not an application. Your details are
                  handled as described in the{" "}
                  <Link
                    href="/privacy"
                    className="inline-flex min-h-11 items-center -my-2.5 px-0.5 underline underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/data-usage"
                    className="inline-flex min-h-11 items-center -my-2.5 px-0.5 underline underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Data Usage
                  </Link>
                  .
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {downloadError && (
            <p role="alert" className="text-footnote text-warn">
              {downloadError}
            </p>
          )}
        </section>

        <p className="flex items-start gap-1.5 px-1 text-footnote text-ink-subtle">
          <SealCheck aria-hidden className="mt-px size-3.5 shrink-0 text-verify" weight="fill" />
          Indicative figures where the dataset is indicative, not live provider quotes. Underwriting
          and final acceptance sit with the provider; credit needs an NCA affordability assessment.
        </p>

        <section
          aria-labelledby="callback"
          className="flex flex-col gap-3 border-t border-line pt-4"
        >
          <div className="flex items-start gap-2.5">
            <PhoneCall
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-accent"
              weight="duotone"
            />
            <div>
              <h3 id="callback" className="font-sans text-title-3 font-bold text-ink">
                One callback, only if you ask
              </h3>
              <p className="mt-1 text-footnote text-ink-muted">
                {bound
                  ? "This choice is stored with the dated summary and cannot be changed after saving."
                  : `Off by default. Turning it on shares this comparison with ${quote.provider}, the provider of this quote, so they may call you once about it.`}
              </p>
            </div>
          </div>

          {bound ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-row border border-line bg-shell px-4 py-3.5 text-footnote text-ink"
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
            <div
              data-consent-row=""
              onClick={() => {
                setLockTouched(true);
                setCallback((value) => !value);
              }}
              className="flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-control text-left focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent"
            >
              <span
                className="mt-0.5 flex shrink-0 items-center"
                onClick={(event) => event.stopPropagation()}
              >
                <Checkbox
                  id="lock-callback"
                  checked={callback}
                  onCheckedChange={(value) => {
                    setLockTouched(true);
                    setCallback(value);
                  }}
                  aria-labelledby="lock-callback-label"
                  aria-describedby={
                    callback ? "lock-callback-help lock-callback-consent" : "lock-callback-help"
                  }
                />
              </span>
              <span className="min-w-0 flex-1">
                <span id="lock-callback-label" className="block text-callout font-medium text-ink">
                  I want one callback
                </span>
                <span
                  id="lock-callback-help"
                  className="mt-0.5 block text-footnote text-ink-subtle"
                >
                  Off by default. Saving the summary records this choice.
                </span>
              </span>
            </div>
          )}

          <AnimatePresence initial={false}>
            {callback && !bound && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={spring.gentle}
              >
                <div
                  id="lock-callback-consent"
                  className="flex flex-col gap-2 rounded-row border border-accent/30 bg-accent-soft/40 px-4 py-3.5"
                >
                  <p className="text-footnote text-ink">
                    I agree that QuoteDesk may share this comparison with {quote.provider}, and that
                    they may call me once about it. Saving the summary records this request.
                  </p>
                  <p className="text-footnote text-ink-muted">
                    You can untick this box before saving the summary. How a callback request is
                    handled is described in the{" "}
                    <Link
                      href="/privacy"
                      className="inline-flex min-h-11 items-center -my-2.5 px-0.5 underline underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
      </div>
    </Sheet>
  );
}
