"use client";

import { Check, Lock, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { providerInitials } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { useOfferDetail } from "@/components/offer-detail-context";
import { RateCardNote } from "@/components/RateCardNote";
import { useQuote } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { CATEGORY_LABEL } from "@/lib/categories";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";
import { priceScopeNote } from "@/lib/price-scope";

/**
 * The full offer, opened from a card. On a phone it is the bottom drawer; from
 * the sm breakpoint it is a centred dialog. It reads the object the card
 * published, so every line here is the same line the card showed.
 */
export function OfferDetailSheet() {
  const { offer, closeOffer } = useOfferDetail();
  const { openQuote } = useQuote();
  const blocked = useBlockedLock(offer?.productId ?? "");
  const turnId = useTurnId();

  const annual = offer?.annualTotalZar !== undefined;
  const hero = offer ? (annual ? offer.annualTotalZar! : offer.monthlyZar) : 0;
  const rows = offer
    ? [
        ...(annual ? [{ label: "Monthly premium", value: formatZar(offer.monthlyZar) }] : []),
        ...(offer.annualPremiumZar !== undefined
          ? [{ label: "Annual premiums", value: formatZar(offer.annualPremiumZar) }]
          : []),
        ...(offer.annualShortfallZar !== undefined
          ? [{ label: "Expected out-of-pocket", value: formatZar(offer.annualShortfallZar) }]
          : []),
        ...(offer.rows ?? []),
      ]
    : [];

  const lock = () => {
    if (!offer || blocked) return;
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
    openQuote(quote, turnId ? { kind: "turn", turnId } : undefined);
    closeOffer();
  };

  return (
    <Sheet open={Boolean(offer)} onClose={closeOffer} title={offer ? offer.name : "Offer details"}>
      {offer && (
        <motion.div
          key={offer.productId}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.gentle}
          className="flex flex-col gap-5 pb-1"
        >
          {/* Link tile header (phase 3): 48px provider tile beside the
              provider/category stack; the catch follows immediately,
              before the figure band. */}
          <header className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-card-sm bg-brand-900 text-[15px] font-semibold tracking-[-0.02em] text-brand-200"
            >
              {providerInitials(offer.provider)}
            </span>
            <div className="min-w-0">
              <p className="text-callout font-medium text-ink">{offer.provider}</p>
              <p className="mt-0.5 text-caption text-ink-subtle">
                {CATEGORY_LABEL[offer.category]}
                {offer.rank ? ` · ${String(offer.rank).padStart(2, "0")}` : ""}
              </p>
            </div>
          </header>

          <div className="border-l-2 border-warn/40 pl-3">
            <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
              <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
              The catch
            </p>
            <p className="mt-2 text-pretty text-body leading-relaxed text-ink">
              {offer.finePrintCatch
                ? keepMoneyTogether(offer.finePrintCatch)
                : "This shortcut did not carry the row's catch. Open the plan card to read the full terms before you lock."}
            </p>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2 border-y border-line py-4">
            <Figure value={formatZar(hero)} size="figure" className="text-ink" />
            <span className="text-caption text-ink-subtle">/ {annual ? "year" : "month"}</span>
          </div>

          {rows.length > 0 && (
            <dl className="flex flex-col gap-2.5 text-callout">
              {rows.map((row) => (
                <div key={row.label} className="flex items-baseline gap-2">
                  <dt className="text-ink-muted">{row.label}</dt>
                  <span aria-hidden className="leader" />
                  <dd className="figure text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <p className="text-caption leading-relaxed text-ink-subtle">
            {priceScopeNote(offer.category).detail}
          </p>

          {offer.highlight && (
            <p className="flex items-start gap-2 text-footnote leading-relaxed text-ink-muted">
              <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
              <span>{keepMoneyTogether(offer.highlight)}</span>
            </p>
          )}

          {(offer.source || offer.basis) && (
            <div className="flex flex-col gap-1 text-caption leading-relaxed text-ink-muted">
              {offer.basis && <p>{offer.basis}</p>}
              {offer.source && (
                <p className="text-caption text-ink-subtle">Source: {offer.source}</p>
              )}
            </div>
          )}

          <RateCardNote productId={offer.productId} className="border-t border-line pt-4" />

          {blocked ? (
            <p className="flex items-start gap-2 rounded-control border border-warn/30 bg-warn-soft/40 px-3.5 py-2.5 text-footnote text-ink">
              <WarningCircle
                aria-hidden
                className="mt-0.5 size-4 shrink-0 text-warn"
                weight="fill"
              />
              <span>The rate table does not back this figure, so it cannot be locked.</span>
            </p>
          ) : (
            <Button
              fullWidth
              className="h-14"
              onClick={lock}
              icon={<Lock aria-hidden className="size-4" />}
              aria-label={`Lock quote for ${offer.provider} ${offer.name}`}
            >
              Lock quote
            </Button>
          )}
        </motion.div>
      )}
    </Sheet>
  );
}
