"use client";

import { Check, Lock, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { ProviderMark } from "@/components/ui/ProviderMark";
import { Sheet } from "@/components/ui/Sheet";
import { useOfferDetail } from "@/components/offer-detail-context";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { spring } from "@/lib/motion";

const CATEGORY_LABEL: Record<QuoteCategory, string> = {
  medical: "Medical aid",
  insurance: "Insurance",
  credit: "Personal loan",
};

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
    <Sheet
      open={Boolean(offer)}
      onClose={closeOffer}
      title={offer ? offer.name : "Offer details"}
    >
      {offer && (
        <motion.div
          key={offer.productId}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.gentle}
          className="flex flex-col gap-5 pb-1"
        >
          <header className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-mono text-[10px] text-ink-subtle">
                {CATEGORY_LABEL[offer.category]}
                {offer.rank ? ` · ${String(offer.rank).padStart(2, "0")}` : ""}
              </p>
              {offer.badge && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-verify">
                  <span className="text-ink-subtle/60" aria-hidden>·</span>
                  <SealCheck aria-hidden className="size-3.5 shrink-0" weight="fill" />
                  {offer.badge}
                </span>
              )}
            </div>
            <p className="flex min-w-0 items-center gap-2 text-callout text-ink-muted">
              <ProviderMark name={offer.provider} className="size-5" />
              <span className="truncate">{offer.provider}</span>
            </p>
          </header>

          <div className="flex flex-wrap items-baseline gap-x-2 border-y border-line py-4">
            <Figure value={formatZar(hero)} size="figure" className="text-ink" />
            <span className="font-mono text-[11px] text-ink-subtle">
              / {annual ? "year" : "month"}
            </span>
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

          {offer.highlight && (
            <p className="flex items-start gap-2 text-footnote leading-relaxed text-ink-muted">
              <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
              <span>{keepMoneyTogether(offer.highlight)}</span>
            </p>
          )}

          <div className="rounded-[10px] border border-warn/25 bg-warn-soft/45 px-3.5 py-3">
            <p className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold leading-none text-warn">
              <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
              The catch
            </p>
            <p className="mt-2 text-pretty text-body leading-relaxed text-ink">
              {offer.finePrintCatch
                ? keepMoneyTogether(offer.finePrintCatch)
                : "No further catch was returned with this row."}
            </p>
          </div>

          {(offer.source || offer.basis) && (
            <div className="flex flex-col gap-1 text-caption leading-relaxed text-ink-muted">
              {offer.basis && <p>{offer.basis}</p>}
              {offer.source && (
                <p className="font-mono text-[10px] text-ink-subtle">
                  Source: {offer.source}
                </p>
              )}
            </div>
          )}

          {blocked ? (
            <p className="flex items-start gap-2 rounded-[10px] border border-warn/30 bg-warn-soft/40 px-3.5 py-2.5 text-footnote text-ink">
              <WarningCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" weight="fill" />
              <span>The rate table does not back this figure, so it cannot be locked.</span>
            </p>
          ) : (
            <Button
              fullWidth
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
