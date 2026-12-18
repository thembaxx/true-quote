"use client";

import { useRef, useState } from "react";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { replyToOffer } from "@/lib/refine-event";
import { planShareText } from "@/lib/share-plan";
import { ArrowBendUpLeft, ArrowRight, Check, Copy, WarningCircle, X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CatchText } from "@/components/ui/CatchText";
import { Sheet } from "@/components/ui/Sheet";
import { useOfferDetail } from "@/components/offer-detail-context";
import { RateCardNote, WhyThisPrice } from "@/components/RateCardNote";
import { KnownGaps } from "@/components/KnownGaps";
import { ProviderQuestions } from "@/components/ProviderQuestions";
import { ReportFigure } from "@/components/ReportFigure";
import { useQuote } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { productLabel } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { press, spring } from "@/lib/motion";
import { priceScopeNote } from "@/lib/price-scope";

/**
 * The full offer, opened from a card. On a phone it is the bottom drawer; from
 * the sm breakpoint it is a centred dialog. It reads the object the card
 * published, so every line here is the same line the card showed.
 *
 * Hero presentation: centred provider tile and name, the catch in an inset
 * row before the centred figure, then the breakdown as label/value rows in
 * an inset card — the same packet grammar as the quote cards.
 */
export function OfferDetailSheet() {
  const { offer, closeOffer } = useOfferDetail();
  const reduce = useReducedMotion();
  const { openQuote, openingProductId, lockError, clearLockError } = useQuote();
  const blocked = useBlockedLock(offer?.productId ?? "");
  const turnId = useTurnId();
  const opening = Boolean(offer && openingProductId === offer.productId);

  // Monthly is the hero on every offer surface; annual figures ride in the
  // breakdown rows below, matching the cards the sheet opened from.
  const hero = offer ? offer.monthlyZar : 0;
  const rows = offer
    ? [
        ...(offer.annualPremiumZar !== undefined
          ? [{ label: "Annual premiums", value: formatZar(offer.annualPremiumZar) }]
          : []),
        ...(offer.annualShortfallZar !== undefined
          ? [{ label: "Expected out-of-pocket", value: formatZar(offer.annualShortfallZar) }]
          : []),
        ...(offer.rows ?? []),
      ]
    : [];

  // Whole-card shared-element morph, restored from plans/017 item 6: the
  // content root carries the opening card's turn-scoped layoutId, so the
  // card's rect is the sheet content's entrance (Motion crossfades the two
  // surfaces; the Sheet wrapper's own spring and the drag physics are
  // untouched). Suppressed under reduced motion, on keyboard-activated
  // opens (instant), and for openers that are not card surfaces
  // (sharedMorph false) — in those cases the content keeps its plain fade.
  // The destination's transition drives the open and the card's drives the
  // reverse on close; both already ride spring.gentle.
  const morph = Boolean(offer) && !reduce && !offer?.instant && offer?.sharedMorph !== false;
  const cardLayoutId = offer
    ? offer.messageId
      ? `offer-card-${offer.messageId}-${offer.productId}`
      : `offer-card-${offer.productId}`
    : undefined;
  const tileLayoutId = offer
    ? offer.messageId
      ? `offer-tile-${offer.messageId}-${offer.productId}`
      : `offer-tile-${offer.productId}`
    : undefined;
  const instant = Boolean(offer?.instant) || reduce;

  const replying = useRef(false);
  const [shared, setShared] = useState<{ productId: string; state: "copied" | "failed" } | null>(
    null,
  );
  const shareSummary = async () => {
    if (!offer) return;
    try {
      await navigator.clipboard.writeText(
        planShareText({ ...offer, annualTotalZar: offer.annualTotalZar }),
      );
      setShared({ productId: offer.productId, state: "copied" });
    } catch {
      setShared({ productId: offer.productId, state: "failed" });
    }
  };
  const ask = (field: string, value: string) => {
    if (!offer || blocked) return;
    replying.current = true;
    closeOffer();
    const names: Record<string, string> = {
      "the catch": "catch",
      "monthly cost": "monthlyZar",
      "Annual premiums": "annualPremiumZar",
      "Expected out-of-pocket": "annualShortfallZar",
      "Excess per claim": "excessZar",
      "Over a year": "annualZar",
      "Interest rate a year": "annualRatePct",
      "Instalment before fees": "monthlyInstalmentZar",
      "Account fee a month": "monthlyFeeZar",
      "Service fee a month": "monthlyServiceFeeZar",
      "Credit life a month": "monthlyCreditLifeZar",
      "Initiation fee once-off": "initiationFeeZar",
      "Late-joiner penalty a month": "lateJoinerPenaltyZar",
      "Cost of credit": "totalCostZar",
    };
    replyToOffer(
      offer,
      field,
      value,
      turnId ?? offer.messageId,
      names[field] ?? OFFER_NUMERIC_ATTRIBUTES.find((a) => a.label === field)?.key,
    );
  };
  const lock = async () => {
    if (!offer || blocked || opening) return;
    const quote = {
      productId: offer.productId,
      category: offer.category,
      provider: offer.provider,
      name: offer.name,
      monthlyZar: offer.monthlyZar,
      finePrintCatch: offer.finePrintCatch,
      ...(offer.annualShortfallZar !== undefined
        ? {
            riskLabel: "Expected out-of-pocket care",
            riskZar: offer.annualShortfallZar,
          }
        : {}),
    };
    // Stay open (with the button's pending state) until the server approves:
    // closing on the tap read as "done" while nothing had been recorded yet.
    // A refusal leaves this sheet up so the person can retry in place.
    const opened = await openQuote(quote, turnId ? { kind: "turn", turnId } : undefined);
    if (opened !== false) closeOffer();
  };

  const footer = offer ? (
    blocked ? (
      <p className="flex items-start gap-2 rounded-row border border-warn/30 bg-warn-soft/40 px-4 py-3.5 text-footnote text-ink">
        <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
        <span>Its source dataset does not back this figure, so it cannot be shortlisted.</span>
      </p>
    ) : (
      <div className="flex flex-col gap-2">
        {/* The refusal lands here, beside the retry it belongs to: the dock
            copy behind this sheet's scrim would be invisible. */}
        {lockError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-row border border-warn/30 bg-warn-soft/40 px-4 py-3 text-footnote text-ink"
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
        <p className="text-footnote text-ink-muted">
          Review the offer and save a dated summary next. No callback is requested unless you choose
          one.
        </p>
        <Button
          fullWidth
          className="h-12 rounded-full !bg-[#0A3361] !text-white shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)] hover:!bg-[#0A3361]/90"
          onClick={() => void lock()}
          loading={opening}
          disabled={opening}
          icon={<ArrowRight aria-hidden className="size-4" />}
          aria-label={`Review offer for ${offer.provider} ${offer.name}`}
        >
          {opening ? "Checking against the rate table…" : "Review this offer"}
        </Button>
      </div>
    )
  ) : undefined;

  return (
    <Sheet
      open={Boolean(offer)}
      onClose={closeOffer}
      returnFocus={() => {
        if (!replying.current) return null;
        replying.current = false;
        return document.getElementById("intent");
      }}
      title={offer ? productLabel(offer.category, offer.productId) : "Offer details"}

      footer={footer}
    >
      {offer && (
        <motion.div
          key={offer.productId}
          layoutId={morph ? cardLayoutId : undefined}
          initial={morph || instant ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={instant ? { duration: 0 } : spring.gentle}
          className="flex flex-col gap-4 pb-1 pt-2"
        >
          <header className="flex items-center gap-3 py-1">
            <ProviderTile
              name={offer.provider}
              size="lg"
              layoutId={morph ? tileLayoutId : undefined}
            />
            <div className="min-w-0 flex-1 wrap-anywhere">
              <h2 className="text-balance font-sans text-provider font-semibold text-ink">
                {offer.provider}
              </h2>
              <p className="text-footnote text-ink-muted">{offer.name}</p>
            </div>
            <p className="text-caption font-medium">
              {offer.rank ? (
                <span className="tabular-nums text-accent">
                  Rank {String(offer.rank).padStart(2, "0")}
                </span>
              ) : null}
            </p>
          </header>

          <div className="rounded-[20px] border border-[rgba(17,19,21,0.05)] bg-catch-soft px-4 py-3.5 shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)]">
            <p className="flex items-center gap-1.5 text-footnote font-semibold leading-snug text-catch">
              <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
              The catch
            </p>
            <p className="mt-2 text-pretty text-body text-ink">
              {offer.finePrintCatch ? (
                <CatchText text={offer.finePrintCatch} />
              ) : (
                "This shortcut did not carry the row's catch. Open the plan card to read the full terms before you lock."
              )}
            </p>
            {!blocked && offer.finePrintCatch && (
              <motion.button
                type="button"
                className="mt-1 min-h-11 text-callout font-medium text-catch"
                whileTap={press}
                transition={spring.snappy}
                onClick={() => ask("the catch", offer.finePrintCatch)}
              >
                Ask about this catch
              </motion.button>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-1">
            <Figure value={formatZar(hero)} size="hero" className="justify-center text-ink" />
            <span className="text-footnote text-ink-subtle">/ month · indicative</span>
          </div>

          {!blocked && (
            <motion.button
              type="button"
              className="min-h-11 text-left text-callout font-medium text-accent"
              whileTap={press}
              transition={spring.snappy}
              onClick={() => ask("monthly cost", formatZar(hero))}
            >
              Ask about the monthly cost
            </motion.button>
          )}
          {offer.basis && <p className="text-body text-ink-muted">{offer.basis}</p>}
          {rows.length > 0 && (
            <dl className="flex flex-col divide-y divide-line rounded-row bg-inset px-4 text-callout">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5"
                >
                  <dt className="text-ink-muted">{row.label}</dt>
                  <dd className="figure text-right text-ink">
                    {blocked ? (
                      row.value
                    ) : (
                      <motion.button
                        type="button"
                        aria-label={"Ask about " + row.label + " " + row.value}
                        className="inline-flex min-h-11 min-w-11 items-center justify-end gap-2 text-accent"
                        whileTap={press}
                        transition={spring.snappy}
                        onClick={() => ask(row.label, row.value)}
                      >
                        {row.value}
                        <ArrowBendUpLeft aria-hidden />
                      </motion.button>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {(!offer.basis || offer.category !== "credit") && (
            <p className="px-1 text-footnote text-ink-subtle">
              {priceScopeNote(offer.category).detail}
            </p>
          )}

          {offer.highlight && (
            <p className="flex items-start gap-2 px-1 text-footnote text-ink-muted">
              <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
              <span>{keepMoneyTogether(offer.highlight)}</span>
            </p>
          )}

          {offer.source && (
            <p className="px-1 text-caption text-ink-subtle">Source: {offer.source}</p>
          )}

          <div className="flex flex-col gap-2 px-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void shareSummary()}
                icon={<Copy aria-hidden className="size-4" />}
              >
                Copy plan summary
              </Button>
              {shared?.productId === offer.productId && shared.state === "copied" && (
                <p role="status" className="text-footnote text-ink-muted">
                  Summary copied. Private notes and household details are not included.
                </p>
              )}
              {shared?.productId === offer.productId && shared.state === "failed" && (
                <p role="status" className="text-footnote text-catch">
                  Copy did not work on this device. Select the plan details and copy them.
                </p>
              )}
            </div>
          </div>

          <WhyThisPrice productId={offer.productId} className="px-1" />
          <ProviderQuestions
            productId={offer.productId}
            category={offer.category}
            finePrintCatch={offer.finePrintCatch}
            className="px-1"
          />
          <KnownGaps productId={offer.productId} category={offer.category} className="px-1" />
          <RateCardNote productId={offer.productId} className="px-1" />
          <ReportFigure productId={offer.productId} className="px-1" />
        </motion.div>
      )}
    </Sheet>
  );
}
