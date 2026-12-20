"use client";

import { useRef } from "react";
import { CaretRight, Check } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { PointerSheen, useAppReducedMotion, usePointerSheen } from "@/components/motion/primitives";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  press,
  spring,
  staggerDelay,
} from "@/lib/motion";
import { useIntake, type QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import {
  useDeckEntranceDelay,
  useDeckLayoutTransitions,
  useDeckRegistration,
} from "@/components/deck-context";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { ProviderTile } from "@/components/ui/ProviderMark";
import { CATEGORY_SOURCE } from "@/lib/categories";
import {
  AttributeRows,
  CatchBlock,
  CoverLine,
  ProvenanceLine,
  WithinBudgetPill,
} from "@/components/cards/CardExtras";

/**
 * One plan over twelve months: premiums plus the year's expected
 * out-of-pocket gap. Same shell grammar as the offer cards — white
 * packet, inset rows, catch before the annual figure. The breakdown bar
 * splits that figure into its premium and care-gap shares; it moves by
 * transform only. The footer's View details button opens the detail
 * drawer at every width, so the card text stays selectable.
 */
export function AnnualCostCard({
  productId,
  category,
  provider,
  name,
  monthlyPremiumZar,
  annualPremiumZar,
  annualShortfallZar,
  annualTotalZar,
  highlight,
  finePrintCatch,
  rank,
  withinBudget,
  tier,
  lateJoinerPenaltyPct,
  lateJoinerPenaltyZar,
  gpCopayZar,
  specialistCopayZar,
  admissionCopayZar,
  dayToDayNote,
  waitingPeriodNote,
  gpCoverPct,
  specialistCoverPct,
  dayClinicCoverPct,
  admissionCoverPct,
  chronicMedsCoverPct,
}: {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyPremiumZar: number;
  annualPremiumZar: number;
  annualShortfallZar: number;
  annualTotalZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
  withinBudget?: boolean;
  tier?: "hospital-only" | "saver" | "comprehensive";
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
  gpCoverPct?: number;
  specialistCoverPct?: number;
  dayClinicCoverPct?: number;
  admissionCoverPct?: number;
  chronicMedsCoverPct?: number;
}) {
  const { openOffer } = useOfferDetail();
  // Turn-scoped layoutId, as in OfferCardShell: no cross-turn shared-element snaps.
  const { messageId } = useIntake();
  // Input modality for this tap (plans/028): keyboard opens are instant in
  // the detail sheet (no shared-element morph). Ref-read at click time.
  const keyboardModality = useRef(false);
  const reduce = useAppReducedMotion();
  const sheen = usePointerSheen();
  // Cards inside a SectionGrid stagger by their visible slot (including while
  // streaming in batches or after filtering); standalone cards fall back to rank.
  const arriveDelay = useDeckEntranceDelay(rank);
  // Wide-grid filtering/reordering glides this card to its new slot and
  // fades it out when it leaves; the phone deck swaps instantly, and
  // reduced motion keeps only the exit fade (cardExit drops the movement).
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  useDeckRegistration({
    productId,
    category,
    monthlyZar: monthlyPremiumZar,
    finePrintCatch,
    provider,
    name,
    annualTotalZar,
  });
  // Phone decks are summary-only (globals.css hides `[data-card-more]`
  // under 40rem; the detail sheet carries those lines); wider surfaces
  // always show everything on the card.
  const total = Math.max(annualPremiumZar + annualShortfallZar, 1);
  const premiumShare = Math.round((annualPremiumZar / total) * 100);

  // The cover shares the phone card hides ride along to the sheet, so the
  // one details surface really does carry everything the card withheld.
  const coverRows: { label: string; value: string }[] = [];
  if (gpCoverPct !== undefined) coverRows.push({ label: "GP cover", value: `${gpCoverPct}%` });
  if (specialistCoverPct !== undefined)
    coverRows.push({ label: "Specialist cover", value: `${specialistCoverPct}%` });
  if (dayClinicCoverPct !== undefined)
    coverRows.push({ label: "Day clinic cover", value: `${dayClinicCoverPct}%` });
  if (admissionCoverPct !== undefined)
    coverRows.push({ label: "Hospital cover", value: `${admissionCoverPct}%` });
  if (chronicMedsCoverPct !== undefined)
    coverRows.push({ label: "Chronic meds cover", value: `${chronicMedsCoverPct}%` });

  const open = () =>
    openOffer({
      productId,
      category,
      provider,
      name,
      monthlyZar: monthlyPremiumZar,
      annualPremiumZar,
      annualShortfallZar,
      annualTotalZar,
      highlight,
      finePrintCatch,
      rank,
      basis: "Twelve months of premiums plus the expected out-of-pocket care gap.",
      source: CATEGORY_SOURCE[category],
      messageId,
      ...(keyboardModality.current ? { instant: true } : {}),
      ...(coverRows.length > 0 ? { rows: coverRows } : {}),
    });

  return (
    <motion.article
      layoutId={messageId ? `offer-card-${messageId}-${productId}` : `offer-card-${productId}`}
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, true)}
      data-surface="card"
      data-deck-card=""
      data-entrance-delay={arriveDelay}
      {...sheen}
      className={`card-specular relative grid h-full grid-rows-[auto_auto_1fr_auto] rounded-card border bg-shell px-5 py-4 ${
        rank === 1 ? "border-accent/35 dark:border-accent/28" : "border-line/85 dark:border-line"
      }`}
    >
      <PointerSheen />
      <header
        data-card-header=""
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 pb-3"
      >
        <ProviderTile
          name={provider}
          size="md"
          layoutId={messageId ? `offer-tile-${messageId}-${productId}` : `offer-tile-${productId}`}
        />
        <h3 className="min-w-0 font-sans text-provider font-semibold leading-snug text-ink">
          <span className="block break-words hyphens-auto">{provider}</span>
          <span className="block break-words hyphens-auto text-body font-normal text-ink-muted">
            {name}
          </span>
        </h3>
        {rank ? (
          <span
            aria-hidden
            className={`shrink-0 self-start text-caption tabular-nums ${
              rank === 1 ? "font-semibold text-accent" : "font-medium text-ink-subtle"
            }`}
          >
            {String(rank).padStart(2, "0")}
          </span>
        ) : null}
      </header>

      <CatchBlock text={finePrintCatch} provider={provider} name={name} />

      <div data-card-body="" className="flex flex-col border-t border-line/80 pt-3">
        <MoneyPair
          primary={formatZar(annualTotalZar)}
          cadence="/ year"
          secondary={formatZar(monthlyPremiumZar)}
          secondaryLabel="premium / month"
        />
        {/* Budget verdict with its figure (plans/020), as on OfferCardShell. */}
        {withinBudget !== undefined && (
          <div className="mt-2.5">
            <WithinBudgetPill withinBudget={withinBudget} />
          </div>
        )}
        {/* The premium/care split and the structured costs lead at every
            width; only cover shares, provenance and the highlight wait for
            the sheet on phones (all three are in it). */}
        <div className="mt-3">
          <div
            aria-hidden
            className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-catch-soft"
          >
            <motion.span
              className="h-full rounded-full bg-ink-subtle"
              style={{ width: `${premiumShare}%`, transformOrigin: "left" }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...spring.gentle, delay: arriveDelay }}
            />
            <motion.span
              className="h-full rounded-full bg-catch"
              style={{ width: `${100 - premiumShare}%`, transformOrigin: "left" }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...spring.gentle, delay: arriveDelay + staggerDelay(1) }}
            />
          </div>
          <p className="mt-2 text-footnote tabular-nums text-ink-subtle">
            Premiums {formatZar(annualPremiumZar)} ({premiumShare}%) · expected care{" "}
            {formatZar(annualShortfallZar)} ({100 - premiumShare}%)
          </p>
        </div>
        <AttributeRows
          attributes={{
            tier,
            lateJoinerPenaltyZar,
            lateJoinerPenaltyPct,
            gpCopayZar,
            specialistCopayZar,
            admissionCopayZar,
            dayToDayNote,
            waitingPeriodNote,
          }}
        />
      </div>

      {/* Provenance and the highlight are their own child, so the featured card
          can set them in its left column under the catch (globals.css). */}
      <div data-card-more className="mt-3 border-t border-line/70 pt-3">
        <div className="flex flex-col gap-1">
          <CoverLine
            cover={{
              gpCoverPct,
              specialistCoverPct,
              dayClinicCoverPct,
              admissionCoverPct,
              chronicMedsCoverPct,
            }}
          />
          <ProvenanceLine productId={productId} />
        </div>
        {highlight && (
          <p className="mt-3 flex gap-2 border-t border-line/70 pt-2.5 text-footnote text-ink-muted">
            <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-accent" weight="bold" />
            <span>{keepMoneyTogether(highlight)}</span>
          </p>
        )}
      </div>

      <div data-card-action="" className="mt-4">
        <motion.button
          type="button"
          onClick={open}
          onPointerDownCapture={() => {
            keyboardModality.current = false;
          }}
          onKeyDownCapture={(event) => {
            if (event.key === "Enter" || event.key === " ") keyboardModality.current = true;
          }}
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          aria-label={`View details for ${provider} ${name} and shortlist`}
          className={`group inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-4 text-callout font-medium transition-[background-color,border-color,color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            rank === 1
              ? "border-accent/30 bg-accent-soft/65 text-accent shadow-[inset_0_1px_0_rgb(255_255_255_/_0.4)] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.06)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-fill [@media(hover:hover)_and_(pointer:fine)]:hover:text-on-accent"
              : "border-line-strong/80 bg-shell text-ink shadow-[inset_0_1px_0_rgb(255_255_255_/_0.5)] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.05)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent"
          }`}
        >
          View details
          <CaretRight
            aria-hidden
            className="size-4 transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
          />
        </motion.button>
      </div>
    </motion.article>
  );
}
