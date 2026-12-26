"use client";

import { useRef, useState } from "react";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { replyToOffer } from "@/lib/refine-event";
import { planShareText } from "@/lib/share-plan";
import { ArrowBendUpLeft } from "@phosphor-icons/react/dist/csr/ArrowBendUpLeft";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Button } from "@/components/ui/Button";
import { OfferSummary } from "./OfferSummary";
import type { OfferDetail } from "./offer-detail-context";
import { Sheet } from "@/components/ui/Sheet";
import { useOfferDetail } from "@/components/offer-detail-context";
import { RateCardNote, WhyThisPrice } from "@/components/RateCardNote";
import { KnownGaps } from "@/components/KnownGaps";
import { ProviderQuestions } from "@/components/ProviderQuestions";
import { ReportFigure } from "@/components/ReportFigure";
import { useQuote } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { duration, ease, press, spring } from "@/lib/motion";
import { priceScopeNote } from "@/lib/price-scope";

/** Carry the source amount through review without parsing a formatted display row. */
function costToReview(offer: OfferDetail) {
  const { excessZar, initiationFeeZar, lateJoinerPenaltyZar } = offer.attributes ?? {};
  if (excessZar !== undefined) return { riskLabel: "Excess per claim", riskZar: excessZar };
  if (initiationFeeZar !== undefined && initiationFeeZar > 0)
    return { riskLabel: "Once-off initiation fee", riskZar: initiationFeeZar };
  if (offer.annualShortfallZar !== undefined)
    return { riskLabel: "Expected out-of-pocket care", riskZar: offer.annualShortfallZar };
  if (lateJoinerPenaltyZar !== undefined && lateJoinerPenaltyZar > 0)
    return { riskLabel: "Monthly late-joiner penalty", riskZar: lateJoinerPenaltyZar };
  return {};
}

export function OfferDetailSheet() {
  const { offer, closeOffer } = useOfferDetail();
  const reduce = useAppReducedMotion();
  const { openQuote, openingProductId, lockError, clearLockError } = useQuote();
  const blocked = useBlockedLock(offer?.productId ?? "");
  const turnId = useTurnId();
  const opening = Boolean(offer && openingProductId === offer.productId);

  const risk = offer ? costToReview(offer) : {};
  const allRows = offer
    ? [
        ...(offer.annualPremiumZar !== undefined
          ? [{ label: "Annual premiums", value: formatZar(offer.annualPremiumZar) }]
          : []),
        ...(offer.annualShortfallZar !== undefined
          ? [{ label: "Expected out-of-pocket", value: formatZar(offer.annualShortfallZar) }]
          : []),
        ...(offer.annualTotalZar !== undefined
          ? [{ label: "Estimated annual cost", value: formatZar(offer.annualTotalZar) }]
          : []),
        ...(offer.rows ?? []),
      ]
    : [];

  // The highlighted cost is still a reply target. Do not repeat it in the list.
  const riskAmount = risk.riskZar;
  const riskRow =
    riskAmount !== undefined && riskAmount > 0
      ? allRows.find(
          (row) =>
            /^(excess|initiation fee|late-joiner penalty|expected out-of-pocket)\b/i.test(
              row.label,
            ) && row.value === formatZar(riskAmount),
        )
      : undefined;
  const rows = allRows.filter((row) => row !== riskRow);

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
      "Estimated annual cost": "annualTotalZar",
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
      ...risk,
    };
    // Stay open (with the button's pending state) until the server approves:
    // closing on the tap read as "done" while nothing had been recorded yet.
    // A refusal leaves this sheet up so the person can retry in place.
    const opened = await openQuote(quote, turnId ? { kind: "turn", turnId } : undefined);
    if (opened !== false) closeOffer();
  };

  const footer = offer ? (
    blocked ? (
      <p className="flex items-start gap-2 rounded-row border border-warn/30 bg-warn-soft/40 px-4 py-3.5 text-body text-ink">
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
            className="flex items-start gap-2 rounded-row border border-warn/30 bg-warn-soft/40 px-4 py-3 text-body text-ink"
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
        <p className="text-center text-body text-ink-muted">No callback unless you ask for one.</p>
        <Button
          variant="primary"
          fullWidth
          className="rounded-full py-2.5 font-semibold"
          onClick={() => void lock()}
          loading={opening}
          disabled={opening}
          icon={<ArrowRight aria-hidden className="size-4" />}
          aria-label={`Review offer for ${offer.provider} ${offer.name}`}
        >
          {opening ? "Checking offer…" : "Review offer"}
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
      compactHeader
      title="Offer details"
      footer={footer}
    >
      {offer && (
        <motion.div
          key={offer.productId}
          layoutId={morph ? cardLayoutId : undefined}
          initial={morph || instant ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={instant ? { duration: 0 } : spring.gentle}
          className="quote-detail offer-details flex flex-col gap-5"
        >
          <OfferSummary
            quote={{ ...offer, ...risk }}
            rank={offer.rank}
            riskField={riskRow?.label}
            tileLayoutId={morph ? tileLayoutId : undefined}
            ask={blocked ? undefined : ask}
          />
          <motion.div
            initial={instant ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              instant
                ? { duration: 0 }
                : { duration: duration.short, delay: morph ? 0.06 : 0, ease: ease.out }
            }
            className="flex flex-col gap-5"
          >
            {offer.basis && <p className="text-body text-ink-muted">{offer.basis}</p>}
            {rows.length > 0 && (
              <section aria-label="Offer breakdown" className="offer-breakdown">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 pb-2.5">
                  <h3 className="text-callout font-semibold tracking-normal text-ink">Breakdown</h3>
                  {!blocked && (
                    <span className="text-footnote text-ink-subtle">Tap a figure to ask</span>
                  )}
                </div>
                <dl className="divide-y divide-line/60 border-y border-line/60">
                  {rows.map((row) => (
                    <div
                      key={row.label}
                      className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-1 text-body"
                    >
                      <dt className="min-w-0 flex-1 basis-32 text-pretty text-ink-muted">
                        {row.label}
                      </dt>
                      <dd className="ml-auto min-w-0 wrap-anywhere text-right font-medium tabular-nums text-ink">
                        {blocked ? (
                          row.value
                        ) : (
                          <motion.button
                            type="button"
                            aria-label={"Ask about " + row.label + " " + row.value}
                            className="inline-flex min-h-11 min-w-11 items-center justify-end gap-2 rounded-full pl-3 pr-1 text-right transition-colors hover:bg-inset focus-visible:outline-2 focus-visible:outline-accent"
                            whileTap={reduce ? undefined : press}
                            transition={spring.snappy}
                            onClick={() => ask(row.label, row.value)}
                          >
                            {row.value}
                            <ArrowBendUpLeft
                              aria-hidden
                              className="size-3.5 shrink-0 text-ink-subtle"
                            />
                          </motion.button>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {(!offer.basis || offer.category !== "credit") && (
              <p className="text-footnote text-ink-subtle">
                {priceScopeNote(offer.category).detail}
              </p>
            )}

            {offer.highlight && (
              <p className="flex items-start gap-2.5 text-body text-ink-muted">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-verify" weight="bold" />
                <span>{keepMoneyTogether(offer.highlight)}</span>
              </p>
            )}

            <div className="flex flex-col gap-2">
              <Button
                variant="ghost"
                fullWidth
                className="rounded-full bg-inset text-ink hover:bg-line/70"
                size="sm"
                onClick={() => void shareSummary()}
                icon={<Copy aria-hidden className="size-4" />}
              >
                Copy plan summary
              </Button>
              {shared?.productId === offer.productId && shared.state === "copied" && (
                <p role="status" className="text-center text-footnote text-ink-muted">
                  Summary copied. Private notes and household details are not included.
                </p>
              )}
              {shared?.productId === offer.productId && shared.state === "failed" && (
                <p role="status" className="text-center text-footnote text-catch">
                  Copy did not work on this device. Select the plan details and copy them.
                </p>
              )}
            </div>
            <div className="review-tools divide-y divide-line/60 border-y border-line/60 empty:hidden">
              <WhyThisPrice productId={offer.productId} offer={offer} />
              <ProviderQuestions
                productId={offer.productId}
                category={offer.category}
                finePrintCatch={offer.finePrintCatch}
              />
              <KnownGaps productId={offer.productId} category={offer.category} />
            </div>
            <div className="flex flex-col gap-1.5 pb-2">
              {offer.source && (
                <p className="text-footnote text-ink-subtle">Source, {offer.source}</p>
              )}
              <RateCardNote productId={offer.productId} />
              <ReportFigure productId={offer.productId} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </Sheet>
  );
}
