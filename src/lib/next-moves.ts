import type { InlineOffer, InlineSummary } from "@/lib/inline-result";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { formatZar, toCents } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";

/**
 * The next moves a finished, verified comparison invites, derived from the
 * figures the reply already shows. Nothing here invents a number: every
 * figure in a chip is either a card's own value or an exact difference
 * between two card values, computed in integer cents. Pressing a chip sends
 * its promptText through dispatchRefineQuery, the same channel a typed
 * follow-up uses; promptText carries no figures, only the names.
 *
 * Kinds:
 * - catch-gap: the top two offers differ on a published charge (excess,
 *   co-payment, fee). Leads with the catch, per the house rule.
 * - near-miss: the two closest-priced offers land within NEAR_MISS_LIMIT of
 *   each other, so price alone does not decide and the catch has to.
 * - rank-flip: the engine ranked an offer first that is not the cheapest,
 *   and the chip asks why.
 */

export type NextMoveKind = "catch-gap" | "near-miss" | "rank-flip";

export interface NextMove {
  kind: NextMoveKind;
  /** The chip label. Contains the derived figure and the product names. */
  label: string;
  /** The follow-up sent as the person's next message. Carries no figures. */
  promptText: string;
}

/** Two offers this close in price are a near miss: the catch decides. */
export const NEAR_MISS_LIMIT = 0.05;

/**
 * Charges where a lower figure means a smaller bill or a smaller claim-time
 * surprise. Mirrors the charge set DecisionTools offers as budget limits;
 * percentages and terms are deliberately absent.
 */
const CHARGE_KEYS = new Set([
  "excessZar",
  "gpCopayZar",
  "specialistCopayZar",
  "admissionCopayZar",
  "initiationFeeZar",
  "monthlyServiceFeeZar",
  "monthlyFeeZar",
  "monthlyCreditLifeZar",
]);

const LABELS = new Map(OFFER_NUMERIC_ATTRIBUTES.map((def) => [def.key, def.label]));

/** The price basis of a set of offers: annual totals only when every row has one. */
function priceBasis(offers: InlineOffer[]): "annual" | "monthly" {
  return offers.length > 0 && offers.every((o) => o.annualTotalZar !== undefined)
    ? "annual"
    : "monthly";
}

function priceOf(offer: InlineOffer, basis: "annual" | "monthly"): number {
  return basis === "annual" ? (offer.annualTotalZar as number) : offer.monthlyZar;
}

const names = (offer: InlineOffer) => offer.provider + " " + offer.name;

/** The label unit that matches the price basis: "a month" or "a year". */
const UNIT = { monthly: "a month", annual: "a year" } as const;

/**
 * Derives at most two next-move chips from a verified inline summary.
 * Returns [] for a single offer, a prose answer or anything unpriced:
 * a chip only ever appears where the shown figures support it.
 */
export function nextMoves(summary: InlineSummary | null): NextMove[] {
  if (!summary || !summary.best || summary.count < 2) return [];

  const best = summary.best;
  const peers = summary.offers.filter(
    (offer) => offer.productId !== best.productId && offer.category === best.category,
  );
  if (peers.length === 0) return [];

  const moves: NextMove[] = [];
  const priceBasisKind = priceBasis(summary.offers);
  const unit = UNIT[priceBasisKind];

  // Catch-gap: the largest published charge where a peer is lower than the
  // ranked best. The chip names the gap and asks what it means.
  let gapKey: string | null = null;
  let gapPeer: InlineOffer | null = null;
  let gapCents = 0;
  for (const peer of peers) {
    for (const key of CHARGE_KEYS) {
      const own = best.attributes?.[key];
      const theirs = peer.attributes?.[key];
      if (own === undefined || theirs === undefined || theirs >= own) continue;
      const diff = toCents(own) - toCents(theirs);
      if (diff > gapCents) {
        gapCents = diff;
        gapKey = key;
        gapPeer = peer;
      }
    }
  }
  if (gapKey && gapPeer) {
    const label = LABELS.get(gapKey) ?? gapKey;
    moves.push({
      kind: "catch-gap",
      label: keepMoneyTogether(
        `${label} ${formatZar(gapCents / 100)} lower on ${gapPeer.name}. What does that mean?`,
      ),
      promptText: `Explain the ${label.toLowerCase()} difference between ${names(best)} and ${names(gapPeer)}`,
    });
  }

  // Near-miss or rank-flip: one chip about the price race, chosen by whether
  // the engine's first pick is also the cheapest.
  const sorted = [...summary.offers]
    .filter((offer) => offer.category === best.category)
    .sort((a, b) => priceOf(a, priceBasisKind) - priceOf(b, priceBasisKind));
  const cheapest = sorted[0];
  if (summary.basis === "rank" && cheapest.productId !== best.productId) {
    const diff =
      toCents(priceOf(best, priceBasisKind)) - toCents(priceOf(cheapest, priceBasisKind));
    if (diff > 0) {
      moves.push({
        kind: "rank-flip",
        label: keepMoneyTogether(
          `${cheapest.name} is ${formatZar(diff / 100)} less ${unit}. Why does ${best.name} rank first?`,
        ),
        promptText: `Why does the engine rank ${names(best)} first when ${names(cheapest)} costs less ${unit}?`,
      });
    }
  } else {
    const first = sorted[0];
    const second = sorted[1];
    const lower = priceOf(first, priceBasisKind);
    const diff = toCents(priceOf(second, priceBasisKind)) - toCents(lower);
    if (diff > 0 && diff / toCents(lower) <= NEAR_MISS_LIMIT) {
      moves.push({
        kind: "near-miss",
        label: keepMoneyTogether(
          `${names(first)} and ${names(second)} are within ${formatZar(diff / 100)} ${unit}. Compare the catch side by side.`,
        ),
        promptText: `Compare ${names(first)} and ${names(second)} side by side`,
      });
    }
  }

  return moves.slice(0, 2);
}
