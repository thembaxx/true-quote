"use client";

import { Check, Lock, WarningCircle, X } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CatchText } from "@/components/ui/CatchText";
import { Sheet } from "@/components/ui/Sheet";
import { useOfferDetail } from "@/components/offer-detail-context";
import { RateCardNote } from "@/components/RateCardNote";
import { useQuote } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { CATEGORY_LABEL } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { chromeDelay, duration, ease, spring } from "@/lib/motion";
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
            <button
              type="button"
              onClick={clearLockError}
              aria-label="Dismiss proposal error"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <X aria-hidden className="size-4" />
            </button>
          </p>
        )}
        <Button
          fullWidth
          className="h-14"
          onClick={() => void lock()}
          loading={opening}
          disabled={opening}
          icon={<Lock aria-hidden className="size-4" />}
          aria-label={`Shortlist quote for ${offer.provider} ${offer.name}`}
        >
          {opening ? "Checking against the rate table…" : "Shortlist quote"}
        </Button>
      </div>
    )
  ) : undefined;

  return (
    <Sheet
      open={Boolean(offer)}
      onClose={closeOffer}
      title={offer ? `${offer.provider} ${offer.name}` : "Offer details"}
      hideHeaderTitle
      footer={footer}
    >
      {offer && (
        <motion.div
          key={offer.productId}
          layoutId={morph ? cardLayoutId : undefined}
          initial={morph || instant ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={instant ? { duration: 0 } : spring.gentle}
          className="flex flex-col gap-3.5 pb-1 pt-2"
        >
          <header className="flex flex-col items-center gap-2 px-4 text-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: duration.short, ease: ease.out, delay: chromeDelay(0) }}
            >
              <ProviderTile
                name={offer.provider}
                size="hero"
                layoutId={morph ? tileLayoutId : undefined}
              />
            </motion.div>
            <motion.h2
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: duration.short, ease: ease.out, delay: chromeDelay(1) }}
              className="mt-1 text-balance font-sans text-title-2 font-semibold text-ink"
            >
              {offer.provider}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: duration.short, ease: ease.out, delay: chromeDelay(2) }}
              className="text-callout text-ink-muted"
            >
              {offer.name}
            </motion.p>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: duration.short, ease: ease.out, delay: chromeDelay(3) }}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset/80 px-3 py-1 text-caption font-medium text-ink-subtle"
            >
              <span>{CATEGORY_LABEL[offer.category]}</span>
              {offer.rank ? (
                <span className="tabular-nums text-accent">
                  · #{String(offer.rank).padStart(2, "0")}
                </span>
              ) : null}
            </motion.p>
          </header>

          <div className="rounded-row border border-catch/25 bg-catch-soft/55 px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-catch">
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
          </div>

          <div className="flex flex-col items-center gap-1 py-2 text-center">
            <Figure value={formatZar(hero)} size="hero" className="justify-center text-ink" />
            <span className="text-caption text-ink-subtle">/ month · indicative</span>
          </div>

          {rows.length > 0 && (
            <dl className="flex flex-col divide-y divide-line border-y border-line text-callout">
              {rows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-ink-muted">{row.label}</dt>
                  <dd className="figure text-right text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <p className="px-1 text-footnote text-ink-subtle">
            {priceScopeNote(offer.category).detail}
          </p>

          {offer.highlight && (
            <p className="flex items-start gap-2 px-1 text-footnote text-ink-muted">
              <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
              <span>{keepMoneyTogether(offer.highlight)}</span>
            </p>
          )}

          {(offer.source || offer.basis) && (
            <div className="flex flex-col gap-1 px-1 text-caption text-ink-muted">
              {offer.basis && <p>{offer.basis}</p>}
              {offer.source && (
                <p className="text-caption text-ink-subtle">Source: {offer.source}</p>
              )}
            </div>
          )}

          <RateCardNote productId={offer.productId} className="px-1" />
        </motion.div>
      )}
    </Sheet>
  );
}
