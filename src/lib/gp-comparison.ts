/**
 * Shared GP comparison behaviour for the inline adjustment and the expanded
 * GP tool. The engine in `engine/explore.ts` stays the single source of truth
 * for every number; this module only resolves an explicit pair and turns one
 * engine result into the words both surfaces use, so the inline stepper and
 * the deeper comparison can never drift in wording, units or labels.
 */
import { compareGp, gpBreakdown, MAX_GP_VISITS, visitCurve } from "@/lib/engine/explore";
import { eventShareCents } from "@/lib/engine/medical";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { productLabel } from "@/lib/categories";
import type { InlineOffer } from "@/lib/inline-result";

export type GpPairCohort = "known_base_reversal" | "complete_known_base" | "incomplete_base";

export function gpPairCohort(a: InlineOffer, b: InlineOffer, visits = 0): GpPairCohort {
  const first = MEDICAL_PLANS.find((plan) => a.category === "medical" && plan.id === a.productId);
  const second = MEDICAL_PLANS.find((plan) => b.category === "medical" && plan.id === b.productId);
  if (!first || !second) return "incomplete_base";
  if (eventShareCents(first, "gp_visit") === null || eventShareCents(second, "gp_visit") === null)
    return "incomplete_base";
  const outcome = describeGpOutcome(a, b, visits);
  return outcome.kind === "tie_then_reversal" || outcome.kind === "reversal_no_tie"
    ? "known_base_reversal"
    : outcome.kind === "missing"
      ? "incomplete_base"
      : "complete_known_base";
}

export interface GpCostChange {
  productId: string;
  label: string;
  premiumZar: number;
  beforeCareZar: number;
  afterCareZar: number;
  beforeTotalZar: number;
  afterTotalZar: number;
  deltaCents: number;
}

export interface GpScenarioChange {
  beforeVisits: number;
  afterVisits: number;
  rows: [GpCostChange, GpCostChange];
}

/**
 * Compare the same ordered pair at two visit counts. A new pair starts a new
 * change; this function cannot combine source rows from different products.
 * Every amount comes from the shared GP engine, including the unchanged
 * premium. Integer cents are used for the delta so a two-part cost summary
 * cannot drift from the total shown beside it.
 */
export function compareGpScenario(
  a: InlineOffer,
  b: InlineOffer,
  beforeVisits: number,
  afterVisits: number,
): GpScenarioChange | null {
  if (a.productId === b.productId || beforeVisits === afterVisits) return null;
  const rows = [a, b].map((offer) => {
    const before = gpBreakdown(offer, beforeVisits);
    const after = gpBreakdown(offer, afterVisits);
    if (!before || !after) return null;
    return {
      productId: offer.productId,
      label: offerSeriesLabel(offer),
      premiumZar: before.premium,
      beforeCareZar: before.care,
      afterCareZar: after.care,
      beforeTotalZar: toZar(toCents(before.premium) + toCents(before.care)),
      afterTotalZar: toZar(toCents(after.premium) + toCents(after.care)),
      deltaCents:
        toCents(after.premium) +
        toCents(after.care) -
        toCents(before.premium) -
        toCents(before.care),
    };
  });
  return rows.every((row) => row !== null)
    ? { beforeVisits, afterVisits, rows: rows as [GpCostChange, GpCostChange] }
    : null;
}

export type GpOutcomeKind =
  | "missing"
  | "identical"
  | "tie_then_separation"
  | "tie_then_reversal"
  | "reversal_no_tie"
  | "no_switch";

export interface GpOutcome {
  kind: GpOutcomeKind;
  /** Spoken status at the selected count: equal or cheaper, in neutral words. */
  statusText: string;
  /** Shared switch, tie and identical wording for inline and expanded views. */
  statement: string;
  /** First whole visit count where the two plans cost the same, when one exists. */
  tie: number | null;
  /** First whole visit count where the ordering strictly reverses, when one exists. */
  switchAt: number | null;
  /** Last whole count before the first strict reversal, when one exists. */
  lastBeforeSwitch: number | null;
  /** A full word label per series, so colour is never the only distinction. */
  labels: readonly [string, string];
  first: number | null;
  second: number | null;
}

export type GpPairFailure =
  | "missing_first"
  | "missing_second"
  | "same_product"
  | "incompatible_category"
  | "missing_catch"
  | "no_second_offer";

export type PairResolution =
  | { ok: true; pair: readonly [InlineOffer, InlineOffer] }
  | { ok: false; reason: GpPairFailure };

/** Every series gets a full word label, so colour is never the only distinction. */
export function offerSeriesLabel(offer: Pick<InlineOffer, "provider" | "name">): string {
  return `${offer.provider} · ${offer.name}`;
}

function pairCompatible(a: InlineOffer, b: InlineOffer): boolean {
  return (
    a.category === b.category &&
    a.productId !== b.productId &&
    productLabel(a.category, a.productId) === productLabel(b.category, b.productId)
  );
}

function hasCatch(offer: InlineOffer): boolean {
  return Boolean(offer.finePrintCatch?.trim());
}

/**
 * Resolve the ordered GP pair. An explicit second choice always wins, and a
 * named plan that is absent or blocked is reported instead of being replaced
 * by the next result: the pair the person asked for is the pair that is shown.
 */
export function resolveGpPair(
  offers: readonly InlineOffer[],
  options: {
    firstId?: string | null;
    secondId?: string | null;
    blocked?: ReadonlySet<string>;
  } = {},
): PairResolution {
  const blocked = options.blocked;
  const isBlocked = (id: string) => blocked?.has(id) === true || blocked?.has("*") === true;
  const eligible = offers.filter(
    (offer) => offer.category === "medical" && !isBlocked(offer.productId),
  );
  const first = options.firstId
    ? eligible.find((offer) => offer.productId === options.firstId)
    : eligible[0];
  if (!first) return { ok: false, reason: "missing_first" };

  if (options.secondId) {
    if (options.secondId === first.productId) return { ok: false, reason: "same_product" };
    const named = eligible.find((offer) => offer.productId === options.secondId);
    // Never silently substitute the next result for a named plan.
    if (!named) return { ok: false, reason: "missing_second" };
    if (!pairCompatible(first, named)) return { ok: false, reason: "incompatible_category" };
    if (!hasCatch(first) || !hasCatch(named)) return { ok: false, reason: "missing_catch" };
    return { ok: true, pair: [first, named] };
  }

  const second = eligible.find(
    (offer) => offer.productId !== first.productId && pairCompatible(first, offer),
  );
  if (!second) return { ok: false, reason: "no_second_offer" };
  if (!hasCatch(first) || !hasCatch(second)) return { ok: false, reason: "missing_catch" };
  return { ok: true, pair: [first, second] };
}

function unit(n: number): string {
  return n === 1 ? "visit" : "visits";
}

/**
 * One description of the GP outcome, shared by the inline stepper and the
 * expanded GP comparison so they cannot drift in wording, units or labels.
 * Every figure comes from `compareGp`/`visitCurve`; nothing is invented here.
 */
export function describeGpOutcome(a: InlineOffer, b: InlineOffer, visits: number): GpOutcome {
  const labels = [offerSeriesLabel(a), offerSeriesLabel(b)] as const;
  const result = compareGp(a, b, visits);
  const curve = visitCurve(a, b);
  if (!result || !curve) {
    return {
      kind: "missing",
      statusText: "This pair cannot be compared on the available GP data.",
      statement:
        "This pair cannot be compared on the available GP data. Ask the scheme for its visit charge. The original comparison is still available.",
      tie: null,
      switchAt: null,
      lastBeforeSwitch: null,
      labels,
      first: null,
      second: null,
    };
  }

  // curve[n] is (a minus b) in cents at n visits: positive means a costs more.
  const cheaperAt = (n: number): InlineOffer | null => (curve[n] > 0 ? b : curve[n] < 0 ? a : null);
  const diff = toCents(result.first) - toCents(result.second);
  const statusText =
    diff === 0
      ? `Equal annual cost at ${visits} ${unit(visits)}.`
      : `${offerSeriesLabel(diff > 0 ? b : a)} costs ${formatZar(
          toZar(Math.abs(diff)),
        )} less a year at ${visits} ${unit(visits)}.`;

  if (result.identical) {
    return {
      kind: "identical",
      statusText,
      statement: `These plans cost the same for premiums plus GP visits from 0 to ${MAX_GP_VISITS} visits a year, so this measure cannot distinguish them. Compare their conditions instead.`,
      tie: null,
      switchAt: null,
      lastBeforeSwitch: null,
      labels,
      first: result.first,
      second: result.second,
    };
  }

  // The initial sign is zero, so compareGp returns a null switch by design.
  // Find the first whole count where the plans separate and name the lower one.
  if (result.initiallyHigher === null) {
    let firstUnequal: number | null = null;
    for (let i = 1; i <= MAX_GP_VISITS; i += 1) {
      if (curve[i] !== 0) {
        firstUnequal = i;
        break;
      }
    }
    if (firstUnequal !== null) {
      const cheaper = cheaperAt(firstUnequal);
      return {
        kind: "tie_then_separation",
        statusText,
        statement: `They start equal at 0 visits. ${
          cheaper ? offerSeriesLabel(cheaper) : "One plan"
        } costs less from ${firstUnequal} ${unit(firstUnequal)} a year.`,
        tie: 0,
        switchAt: null,
        lastBeforeSwitch: null,
        labels,
        first: result.first,
        second: result.second,
      };
    }
  }

  if (result.switchAt !== null) {
    const switchAt = result.switchAt;
    const lastBefore = switchAt - 1;
    const after = cheaperAt(switchAt);
    if (result.tie !== null && result.tie < switchAt) {
      const tie = result.tie;
      const before = tie > 0 ? cheaperAt(tie - 1) : null;
      const beforeText = before
        ? ` Before the tie, ${offerSeriesLabel(before)} costs less through ${tie - 1} ${unit(
            tie - 1,
          )}.`
        : "";
      return {
        kind: "tie_then_reversal",
        statusText,
        statement: `Equal cost at ${tie} ${unit(
          tie,
        )}.${beforeText} ${after ? offerSeriesLabel(after) : "The other plan"} is strictly cheaper from ${switchAt} ${unit(
          switchAt,
        )} a year.`,
        tie,
        switchAt,
        lastBeforeSwitch: lastBefore,
        labels,
        first: result.first,
        second: result.second,
      };
    }
    const before = cheaperAt(lastBefore);
    return {
      kind: "reversal_no_tie",
      statusText,
      statement: `At ${lastBefore} ${unit(lastBefore)}, ${
        before ? offerSeriesLabel(before) : "the first plan"
      } costs less. From ${switchAt} ${unit(switchAt)} a year, ${
        after ? offerSeriesLabel(after) : "the second plan"
      } costs less.`,
      tie: null,
      switchAt,
      lastBeforeSwitch: lastBefore,
      labels,
      first: result.first,
      second: result.second,
    };
  }

  // No strict reversal within the tested range. Mention an end-point tie if
  // one exists, and never claim "always cheaper".
  const tieText = result.tie !== null ? ` Equal cost at ${result.tie} ${unit(result.tie)}.` : "";
  return {
    kind: "no_switch",
    statusText,
    statement: `No change in order within the tested range (0 to ${MAX_GP_VISITS} visits).${tieText}`,
    tie: result.tie,
    switchAt: null,
    lastBeforeSwitch: null,
    labels,
    first: result.first,
    second: result.second,
  };
}
