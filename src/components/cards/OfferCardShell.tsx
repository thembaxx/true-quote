"use client";

import { useRef } from "react";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { formatZar } from "@/lib/engine/money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  cardExit,
  press,
  spring,
} from "@/lib/motion";
import { keepMoneyTogether } from "@/lib/keep-money";
import { useIntake, type QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { useStreaming } from "@/components/streaming-context";
import {
  useDeckCadence,
  useDeckCompare,
  useDeckEntranceDelay,
  useDeckLayoutTransitions,
  useDeckRegistration,
  useDeckRows,
} from "@/components/deck-context";
import { productSource } from "@/lib/categories";
import { MoneyPair } from "@/components/ui/MoneyPair";
import { ProviderTile } from "@/components/ui/ProviderMark";
import {
  AttributeRows,
  CatchBlock,
  CoverLine,
  ProvenanceLine,
  WithinBudgetPill,
} from "@/components/cards/CardExtras";
import {
  CostSpotlight,
  CoverBars,
  ExcessSpotlight,
  ImpactSpotlight,
  InstalmentBreakdown,
  LimitRangeBar,
} from "@/components/cards/CardWidgets";
import { cardWidgetKinds } from "@/lib/card-widgets";

/** Every prop any offer card variant can hero or list, copied from a tool row. */
export interface OfferCardProps {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  highlight?: string;
  finePrintCatch: string;
  rank?: number;
  withinBudget?: boolean;
  /** Quantified impact copied from the tool row (the catch, sized). */
  impactZar?: number;
  impactLabel?: string;
  /** Overrides the card's one detail action label; the catch still leads. */
  nextActionLabel?: string;
  tier?: "hospital-only" | "saver" | "comprehensive";
  excessZar?: number;
  annualPremiumZar?: number;
  annualZar?: number;
  totalCostZar?: number;
  annualRatePct?: number;
  monthlyInstalmentZar?: number;
  monthlyServiceFeeZar?: number;
  monthlyCreditLifeZar?: number;
  initiationFeeZar?: number;
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  totalRepayableZar?: number;
  monthsToSettle?: number;
  monthlyFeeZar?: number;
  minLimitZar?: number;
  maxLimitZar?: number;
  desiredLimitZar?: number;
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
}

/**
 * The trust shell every category card shares: provider row, the catch
 * leading at every width, the hero figure with its budget verdict
 * directly under it (plans/020: the verdict reads with the figure it
 * judges, not after the cost rows), the widgets this row's data earns
 * (resolved by `cardWidgetKinds`, so any credit or insurance row
 * carrying cover shares, an excess, a limit range, instalment parts or a
 * settle cost gets its widget without a card change), its structured
 * costs, provenance, and the one detail sheet button. Charges stay visible
 * always, per AGENTS.md; only cover shares, provenance and the highlight
 * wait for the sheet on phones (all three are in it). The button is the
 * real control at every width, so the catch and figures stay selectable on
 * desktop. Uniqueness lives in the variant's hero caption and basis plus
 * the widget stack its data resolves to, not in a second shell. The prop
 * union stays wide on purpose: it is the copied tool-row vocabulary every
 * variant shares, and narrowing it would fork the shell per category.
 */
export function OfferCardShell({
  card,
  heroCaption,
  basis,
}: {
  card: OfferCardProps;
  heroCaption: string;
  basis: string;
}) {
  const {
    productId,
    category,
    provider,
    name,
    monthlyZar,
    highlight,
    finePrintCatch,
    rank,
    withinBudget,
    impactZar,
    impactLabel,
    nextActionLabel,
    tier,
    excessZar,
    annualPremiumZar,
    annualZar,
    totalCostZar,
    annualRatePct,
    monthlyInstalmentZar,
    monthlyServiceFeeZar,
    monthlyCreditLifeZar,
    initiationFeeZar,
    lateJoinerPenaltyPct,
    lateJoinerPenaltyZar,
    totalRepayableZar,
    monthsToSettle,
    monthlyFeeZar,
    minLimitZar,
    maxLimitZar,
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
  } = card;
  const { openOffer } = useOfferDetail();
  // Shared-layout transitions stay inside the turn that mounted the card: the same plan in
  // two turns must not duplicate one layoutId and snap from the earlier turn's card.
  const { messageId } = useIntake();
  // Input modality for this tap (plans/028, the Segmented exemplar): a
  // keyboard-activated open is marked instant so the detail sheet suppresses
  // its shared-element morph. A ref, not state — the click that follows the
  // capture-phase keydown reads it synchronously, with no re-render.
  const keyboardModality = useRef(false);
  const reduce = useAppReducedMotion();
  // data-streaming reserves minimum heights for ZAR figure slots and bar
  // tracks while the turn is still arriving (see globals.css).
  const streaming = useStreaming();
  // Cards inside a SectionGrid stagger by their visible slot (including while
  // streaming in batches or after filtering); standalone cards fall back to rank.
  const arriveDelay = useDeckEntranceDelay(rank);
  // Wide-grid filtering/reordering glides this card to its new slot and
  // fades it out when it leaves; the phone deck swaps instantly, and
  // reduced motion keeps only the exit fade (cardExit drops the movement).
  const wideGrid = useDeckLayoutTransitions();
  const layoutTransitions = wideGrid && !reduce;
  // No hover lift on the card itself: the card is not the control (its footer
  // button is, so the text stays selectable), and a lift would signpost a
  // click target that does nothing.
  // Like-for-like annual figure for the deck toggle (plans/017 item 12):
  // medical carries annualZar, insurance its annual premium. Credit cards
  // publish neither, so their sections never offer the toggle.
  const annualFigure = annualZar ?? annualPremiumZar;
  const source = productSource(category, productId);
  const cadenceMode = useDeckCadence();
  const deckRows = useDeckRows();
  const compare = useDeckCompare();
  const isCompared = compare.selectedIds.includes(productId);
  const compareBlocked = !isCompared && compare.atLimit;
  const showAnnual = cadenceMode === "annual" && annualFigure !== undefined;
  const priceDeltaLine = (() => {
    const peers = deckRows.filter((row) => row.category === category);
    if (peers.length < 2) return null;
    const comparableAnnual = showAnnual && peers.every((row) => row.annualFigureZar !== undefined);
    const valueOf = (row: (typeof peers)[number]) =>
      comparableAnnual ? (row.annualFigureZar as number) : row.monthlyZar;
    const selfValue = comparableAnnual ? (annualFigure as number) : monthlyZar;
    const period = comparableAnnual ? "year" : "month";
    const sorted = peers.map(valueOf).sort((a, b) => a - b);
    const lowest = sorted[0];
    const diffFromLowest = Math.round((selfValue - lowest) * 100) / 100;
    if (diffFromLowest > 0) {
      return `${formatZar(diffFromLowest)} / ${period} more than lowest here`;
    }
    const nextHigher = sorted.find((value) => value > lowest);
    if (nextHigher !== undefined) {
      const gap = Math.round((nextHigher - lowest) * 100) / 100;
      return `Lowest here · ${formatZar(gap)} / ${period} less than next`;
    }
    return `Same ${comparableAnnual ? "annual" : "monthly"} price across options`;
  })();
  // Widgets the row earned: figures they already show are not repeated as
  // attribute rows beneath them (the detail sheet still lists every row).
  const kinds = cardWidgetKinds(card);
  // When the impact widget already sizes a charge, its attribute row and
  // sheet row would repeat the same figure; suppress by label so a future
  // impact sourced elsewhere never hides an unrelated charge.
  const impactIsInitiation = impactLabel === "Initiation fee once-off";
  const impactIsLateJoiner = impactLabel === "Late-joiner penalty a month";
  useDeckRegistration({
    productId,
    category,
    monthlyZar,
    finePrintCatch,
    provider,
    name,
    ...(annualFigure !== undefined ? { annualFigureZar: annualFigure } : {}),
    ...(excessZar !== undefined ? { excessZar } : {}),
    ...(admissionCopayZar !== undefined ? { admissionCopayZar } : {}),
    ...(tier !== undefined ? { tier } : {}),
    ...(annualPremiumZar !== undefined ? { annualPremiumZar } : {}),
    ...(annualZar !== undefined ? { annualZar } : {}),
    ...(totalCostZar !== undefined ? { totalCostZar } : {}),
    ...(annualRatePct !== undefined ? { annualRatePct } : {}),
    ...(monthlyInstalmentZar !== undefined ? { monthlyInstalmentZar } : {}),
    ...(monthlyServiceFeeZar !== undefined ? { monthlyServiceFeeZar } : {}),
    ...(monthlyCreditLifeZar !== undefined ? { monthlyCreditLifeZar } : {}),
    ...(initiationFeeZar !== undefined ? { initiationFeeZar } : {}),
    ...(lateJoinerPenaltyPct !== undefined ? { lateJoinerPenaltyPct } : {}),
    ...(lateJoinerPenaltyZar !== undefined ? { lateJoinerPenaltyZar } : {}),
    ...(totalRepayableZar !== undefined ? { totalRepayableZar } : {}),
    ...(monthsToSettle !== undefined ? { monthsToSettle } : {}),
    ...(monthlyFeeZar !== undefined ? { monthlyFeeZar } : {}),
    ...(minLimitZar !== undefined ? { minLimitZar } : {}),
    ...(maxLimitZar !== undefined ? { maxLimitZar } : {}),
    ...(gpCopayZar !== undefined ? { gpCopayZar } : {}),
    ...(specialistCopayZar !== undefined ? { specialistCopayZar } : {}),
    ...(dayToDayNote !== undefined ? { dayToDayNote } : {}),
    ...(waitingPeriodNote !== undefined ? { waitingPeriodNote } : {}),
    ...(gpCoverPct !== undefined ? { gpCoverPct } : {}),
    ...(specialistCoverPct !== undefined ? { specialistCoverPct } : {}),
    ...(dayClinicCoverPct !== undefined ? { dayClinicCoverPct } : {}),
    ...(admissionCoverPct !== undefined ? { admissionCoverPct } : {}),
    ...(chronicMedsCoverPct !== undefined ? { chronicMedsCoverPct } : {}),
  });
  // Phone decks are summary-only (globals.css hides `[data-card-more]`
  // under 40rem; the detail sheet carries those lines); wider surfaces
  // always show everything on the card.

  const detailRows: { label: string; value: string }[] = [];
  if (excessZar !== undefined)
    detailRows.push({ label: "Excess per claim", value: formatZar(excessZar) });
  if (annualPremiumZar !== undefined)
    detailRows.push({ label: "Annual premium", value: formatZar(annualPremiumZar) });
  if (annualZar !== undefined)
    detailRows.push({ label: "Over a year", value: formatZar(annualZar) });
  if (annualRatePct !== undefined)
    detailRows.push({ label: "Interest rate a year", value: `${annualRatePct}%` });
  if (monthlyFeeZar !== undefined)
    detailRows.push({ label: "Account fee a month", value: formatZar(monthlyFeeZar) });
  if (minLimitZar !== undefined)
    detailRows.push({ label: "Lowest limit", value: formatZar(minLimitZar) });
  if (maxLimitZar !== undefined)
    detailRows.push({ label: "Highest limit", value: formatZar(maxLimitZar) });
  if (monthlyServiceFeeZar !== undefined)
    detailRows.push({ label: "Service fee a month", value: formatZar(monthlyServiceFeeZar) });
  if (monthlyCreditLifeZar !== undefined)
    detailRows.push({ label: "Credit life a month", value: formatZar(monthlyCreditLifeZar) });
  if (initiationFeeZar !== undefined && !impactIsInitiation)
    detailRows.push({ label: "Initiation fee once-off", value: formatZar(initiationFeeZar) });
  if (lateJoinerPenaltyZar !== undefined && lateJoinerPenaltyZar > 0 && !impactIsLateJoiner)
    detailRows.push({
      label: "Late-joiner penalty a month",
      value: formatZar(lateJoinerPenaltyZar),
    });
  if (impactZar !== undefined)
    detailRows.push({ label: impactLabel ?? "Impact", value: formatZar(impactZar) });
  if (totalCostZar !== undefined)
    detailRows.push({ label: "Cost of credit", value: formatZar(totalCostZar) });
  if (monthsToSettle !== undefined)
    detailRows.push({ label: "Months to settle", value: String(monthsToSettle) });
  if (totalRepayableZar !== undefined)
    detailRows.push({ label: "Total repayable", value: formatZar(totalRepayableZar) });
  // The cover shares the phone card hides ride along to the sheet, so the
  // one details surface really does carry everything the card withheld.
  if (gpCoverPct !== undefined) detailRows.push({ label: "GP cover", value: `${gpCoverPct}%` });
  if (specialistCoverPct !== undefined)
    detailRows.push({ label: "Specialist cover", value: `${specialistCoverPct}%` });
  if (dayClinicCoverPct !== undefined)
    detailRows.push({ label: "Day clinic cover", value: `${dayClinicCoverPct}%` });
  if (admissionCoverPct !== undefined)
    detailRows.push({ label: "Hospital cover", value: `${admissionCoverPct}%` });
  if (chronicMedsCoverPct !== undefined)
    detailRows.push({ label: "Chronic meds cover", value: `${chronicMedsCoverPct}%` });

  const actionLabel = nextActionLabel?.trim() ? nextActionLabel.trim() : "View details";

  const open = () =>
    openOffer({
      productId,
      category,
      provider,
      name,
      monthlyZar,
      finePrintCatch,
      highlight,
      rank,
      basis,
      source,
      messageId,
      attributes: {
        excessZar,
        initiationFeeZar: initiationFeeZar ?? (impactIsInitiation ? impactZar : undefined),
        lateJoinerPenaltyZar: lateJoinerPenaltyZar ?? (impactIsLateJoiner ? impactZar : undefined),
      },
      ...(keyboardModality.current ? { instant: true } : {}),
      ...(detailRows.length > 0 ? { rows: detailRows } : {}),
    });

  const comparisonControl = (
    <>
      {" "}
      {compare.enabled && (
        <motion.button
          type="button"
          aria-pressed={isCompared}
          aria-label={
            isCompared
              ? `Remove ${provider} ${name} from side-by-side comparison`
              : compareBlocked
                ? `Comparison limit of ${compare.maxCompare} plans reached`
                : `Add ${provider} ${name} to side-by-side comparison`
          }
          disabled={compareBlocked}
          whileTap={reduce || compareBlocked ? undefined : press}
          transition={spring.snappy}
          onClick={() => compare.toggleCompare(productId)}
          className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-control border px-3.5 text-callout font-medium transition-[background-color,border-color,color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-45 ${
            isCompared
              ? "border-accent bg-accent-soft text-accent"
              : "border-line bg-shell text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset"
          }`}
        >
          {isCompared ? (
            <Check aria-hidden className="size-4 shrink-0" weight="bold" />
          ) : (
            <Scales aria-hidden className="size-4 shrink-0" />
          )}
          <span>{isCompared ? "Comparing" : "Compare"}</span>
        </motion.button>
      )}
    </>
  );
  if (category === "medical" && !streaming && deckRows.length > 1 && deckRows.length <= 8) {
    return (
      <motion.article
        data-surface="card"
        data-deck-card=""
        data-plan-row=""
        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 py-4"
      >
        <h3
          data-offer-heading={productId}
          tabIndex={-1}
          className="text-provider font-semibold wrap-anywhere"
        >
          {provider} {name}
        </h3>
        <div className="col-span-2">
          <CatchBlock text={finePrintCatch} provider={provider} name={name} />
          <AttributeRows
            attributes={{
              gpCopayZar,
              specialistCopayZar,
              admissionCopayZar,
              lateJoinerPenaltyZar,
              lateJoinerPenaltyPct,
            }}
          />
          {priceDeltaLine && <p className="text-caption text-ink-muted">{priceDeltaLine}</p>}
          {highlight && (
            <p data-card-more className="text-caption text-ink-muted">
              {highlight}
            </p>
          )}
        </div>
        <p className="col-span-2 text-left font-semibold tabular-nums">
          {formatZar(showAnnual ? annualFigure : monthlyZar)}
          <span className="block text-caption font-normal text-ink-muted">
            {showAnnual ? "a year" : "a month"}
          </span>
        </p>
        {withinBudget !== undefined && <WithinBudgetPill withinBudget={withinBudget} />}
        <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-footnote text-ink-muted">{source}</span>
          <button
            type="button"
            className="min-h-11 rounded-full border border-line bg-shell px-4 font-medium text-link active:bg-inset"
            aria-label={"View details for " + provider + " " + name + " and shortlist"}
            onClick={open}
            onKeyDownCapture={() => {
              keyboardModality.current = true;
            }}
            onPointerDown={() => {
              keyboardModality.current = false;
            }}
          >
            View details
          </button>
          {comparisonControl}
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      layoutId={
        !layoutTransitions
          ? undefined
          : messageId
            ? `offer-card-${messageId}-${productId}`
            : `offer-card-${productId}`
      }
      layout={layoutTransitions}
      exit={wideGrid ? cardExit(reduce) : undefined}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(arriveDelay, reduce, true)}
      data-surface="card"
      data-deck-card=""
      data-entrance-delay={arriveDelay}
      {...(streaming ? { "data-streaming": "" } : {})}
      className="relative grid h-full grid-rows-[auto_auto_1fr_auto]"
    >
      <header
        data-card-header=""
        className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 pb-3"
      >
        <ProviderTile
          name={provider}
          size="md"
          layoutId={
            !layoutTransitions
              ? undefined
              : messageId
                ? `offer-tile-${messageId}-${productId}`
                : `offer-tile-${productId}`
          }
        />
        <h3
          data-offer-heading={productId}
          tabIndex={-1}
          className="min-w-0 font-sans text-provider font-semibold text-ink"
        >
          <span className="block break-words hyphens-auto">{provider}</span>
          <span className="block break-words hyphens-auto text-body font-normal text-ink-muted">
            {name}
          </span>
        </h3>
      </header>

      <CatchBlock text={finePrintCatch} provider={provider} name={name} />

      <div data-card-body="" className="flex flex-col">
        {kinds.includes("impact") && (
          <div className="mb-3">
            <ImpactSpotlight label={impactLabel ?? "Impact"} amountZar={impactZar} />
          </div>
        )}
        {/* data-figure-slot: height-reserved during streaming (see globals.css). */}
        <div data-figure-slot="">
          <MoneyPair
            primary={formatZar(showAnnual ? (annualFigure as number) : monthlyZar)}
            cadence={showAnnual ? "/ year" : "/ month"}
            caption={heroCaption}
          />
          {priceDeltaLine && (
            <p className="mt-1.5 text-caption text-ink-muted tabular-nums">{priceDeltaLine}</p>
          )}
        </div>
        {/* The budget verdict sits with the figure it judges, before the
            widgets and cost rows, so the phone glance is catch, figure,
            verdict, charges, CTA in that order. */}
        {withinBudget !== undefined && (
          <div className="mt-3">
            <WithinBudgetPill withinBudget={withinBudget} />
          </div>
        )}
        {kinds.map((kind) => {
          if (kind === "impact") return null;
          if (kind === "limit-range") {
            return (
              <LimitRangeBar
                key={kind}
                minLimitZar={minLimitZar}
                maxLimitZar={maxLimitZar}
                desiredLimitZar={card.desiredLimitZar}
                entranceDelay={arriveDelay}
              />
            );
          }
          if (kind === "cover-bars") {
            return (
              // Cover shares are the phone-hidden group (the detail sheet
              // carries every share as a row), so the bars take the same
              // data-card-more that hides the text line on phones: five
              // bar rows otherwise set a swipe card's whole height.
              <div key={kind} data-card-more>
                <CoverBars
                  cover={{
                    gpCoverPct,
                    specialistCoverPct,
                    dayClinicCoverPct,
                    admissionCoverPct,
                    chronicMedsCoverPct,
                  }}
                  entranceDelay={arriveDelay}
                />
              </div>
            );
          }
          if (kind === "excess") {
            return (
              <ExcessSpotlight
                key={kind}
                excessZar={excessZar}
                annualPremiumZar={annualPremiumZar}
              />
            );
          }
          if (kind === "instalment-breakdown") {
            return (
              <InstalmentBreakdown
                key={kind}
                instalmentZar={monthlyInstalmentZar}
                serviceFeeZar={monthlyServiceFeeZar}
                creditLifeZar={monthlyCreditLifeZar}
                entranceDelay={arriveDelay}
              />
            );
          }
          if (kind === "cost-to-settle") {
            return (
              <CostSpotlight
                key={kind}
                label="Cost to settle"
                amountZar={totalCostZar}
                totalRepayableZar={totalRepayableZar}
                hint={
                  monthsToSettle !== undefined
                    ? `Settles in ${monthsToSettle} months at ${formatZar(monthlyZar)} a month, spending nothing more.`
                    : undefined
                }
              />
            );
          }
          return (
            <CostSpotlight
              key={kind}
              label="Total cost of credit"
              amountZar={totalCostZar}
              totalRepayableZar={totalRepayableZar}
              hint="Registration and transfer costs are not included."
            />
          );
        })}
        {/* Structured costs lead at every width: excess, co-payments and
            fees are never behind the phone deck's View details button.
            Only cover shares, provenance and the highlight wait for the
            sheet on phones (all three are in it). */}
        <AttributeRows
          attributes={{
            tier,
            excessZar: kinds.includes("excess") ? undefined : excessZar,
            annualPremiumZar,
            annualZar,
            totalCostZar:
              kinds.includes("cost-to-settle") || kinds.includes("total-cost")
                ? undefined
                : totalCostZar,
            annualRatePct,
            monthlyInstalmentZar: kinds.includes("instalment-breakdown")
              ? undefined
              : monthlyInstalmentZar,
            monthlyServiceFeeZar: kinds.includes("instalment-breakdown")
              ? undefined
              : monthlyServiceFeeZar,
            monthlyCreditLifeZar: kinds.includes("instalment-breakdown")
              ? undefined
              : monthlyCreditLifeZar,
            initiationFeeZar: impactIsInitiation ? undefined : initiationFeeZar,
            lateJoinerPenaltyZar: impactIsLateJoiner ? undefined : lateJoinerPenaltyZar,
            lateJoinerPenaltyPct,
            totalRepayableZar,
            monthsToSettle: kinds.includes("cost-to-settle") ? undefined : monthsToSettle,
            // On a limit card the fee is the hero figure itself.
            monthlyFeeZar: card.desiredLimitZar !== undefined ? undefined : monthlyFeeZar,
            minLimitZar: kinds.includes("limit-range") ? undefined : minLimitZar,
            maxLimitZar: kinds.includes("limit-range") ? undefined : maxLimitZar,
            gpCopayZar,
            specialistCopayZar,
            admissionCopayZar,
            dayToDayNote,
            waitingPeriodNote,
          }}
        />
      </div>

      {/* Cover shares and the highlight are their own child, so the featured
          card can set them in its left column under the catch (globals.css),
          while the ordinary card keeps them directly under its cost rows.
          Provenance is a sibling named part, not part of that group: phone
          decks hide [data-card-more], and the source/date line stays on the
          card next to the figure it prices instead of waiting in the sheet. */}
      <div data-card-more className="mt-3.5">
        <CoverLine
          cover={
            kinds.includes("cover-bars")
              ? {}
              : {
                  gpCoverPct,
                  specialistCoverPct,
                  dayClinicCoverPct,
                  admissionCoverPct,
                  chronicMedsCoverPct,
                }
          }
        />
        {highlight && (
          <p className="mt-3 text-footnote text-ink-muted">{keepMoneyTogether(highlight)}</p>
        )}
      </div>
      <ProvenanceLine productId={productId} className="mt-3.5" />

      <div data-card-action="" className={`mt-4 ${compare.enabled ? "flex gap-2" : ""}`}>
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
          aria-label={`${actionLabel} for ${provider} ${name} and shortlist`}
          className={`group inline-flex min-h-12 ${compare.enabled ? "min-w-0 flex-1" : "w-full"} items-center justify-center gap-1.5 rounded-full border px-4 text-callout font-semibold transition-[background-color,border-color,color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            rank === 1
              ? "border-transparent bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep"
              : "border-accent/40 bg-accent-soft text-accent [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent"
          }`}
        >
          <span className="truncate">{actionLabel}</span>
          <CaretRight
            aria-hidden
            className="size-4 shrink-0 transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
          />
        </motion.button>
        {comparisonControl}
      </div>
    </motion.article>
  );
}
