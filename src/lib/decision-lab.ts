import { INSURANCE_PLANS } from "./data/insurance-plans";
import { claimExcessCents, insuranceMonthlyCents } from "./engine/insurance";
import type { InlineOffer } from "./inline-result";
import { toCents, toZar } from "./engine/money";
import { OFFER_NUMERIC_ATTRIBUTES } from "./verify/fields";
import { productLabel } from "./categories";

const keys = new Set([
  "excessZar",
  "initiationFeeZar",
  "monthlyServiceFeeZar",
  "monthlyCreditLifeZar",
  "monthlyFeeZar",
  "gpCopayZar",
  "specialistCopayZar",
  "admissionCopayZar",
  "totalRepayableZar",
  "totalCostZar",
  "monthlyInstalmentZar",
]);
export function metricValue(o: InlineOffer, k: string) {
  const value =
    k === "monthlyZar"
      ? o.monthlyZar
      : k === "annualTotalZar"
        ? o.annualTotalZar
        : k === "annualShortfallZar"
          ? o.annualShortfallZar
          : o.attributes?.[k];
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
export function sharedMetrics(offers: InlineOffer[]) {
  const first = offers[0];
  if (
    !first ||
    offers.some(
      (o) =>
        !o.finePrintCatch ||
        o.category !== first.category ||
        productLabel(o.category, o.productId) !== productLabel(first.category, first.productId) ||
        metricValue(o, "monthlyZar") === null,
    )
  )
    return [];
  return [
    { key: "monthlyZar", label: "Monthly payment" },
    { key: "annualTotalZar", label: "Estimated annual total" },
    { key: "annualShortfallZar", label: "Expected annual out-of-pocket cost" },
    ...OFFER_NUMERIC_ATTRIBUTES.filter((x) => keys.has(x.key)),
  ].filter((m) => offers.every((o) => metricValue(o, m.key) !== null));
}
export function rankOptions(offers: InlineOffer[], order: string[]) {
  const allowed = sharedMetrics(offers);
  const fields = order.filter((k) => allowed.some((m) => m.key === k));
  return offers.slice().sort((a, b) => {
    for (const k of fields) {
      const delta = toCents(metricValue(a, k)!) - toCents(metricValue(b, k)!);
      if (delta) return delta;
    }
    return 0;
  });
}
export function switching(current: number, alternative: number, fee: number) {
  if ([current, alternative, fee].some((n) => !Number.isFinite(n) || n < 0 || n > 100_000_000))
    return null;
  const saved = toCents(current) - toCents(alternative);
  const cost = toCents(fee);
  return {
    monthly: toZar(saved),
    breakEven: saved > 0 ? Math.ceil(cost / saved) : null,
    net: (months: number) => toZar(saved * months - cost),
  };
}
function percentagePlan(offer: InlineOffer) {
  return INSURANCE_PLANS.find((p) => p.id === offer.productId && p.excess.kind === "percent");
}

export function claimLimit(offer: InlineOffer) {
  const schedule = percentagePlan(offer)?.excess;
  return schedule?.kind === "percent" ? schedule.byClaim.length : 12;
}

export function claimThreshold(a: InlineOffer, b: InlineOffer) {
  if (a.category !== "insurance" || !sharedMetrics([a, b]).some((x) => x.key === "excessZar"))
    return null;
  if (percentagePlan(a) || percentagePlan(b)) return null;
  const premium = 12 * (toCents(a.monthlyZar) - toCents(b.monthlyZar));
  const excess = toCents(metricValue(a, "excessZar")!) - toCents(metricValue(b, "excessZar")!);
  if (!premium || !excess || Math.sign(premium) === Math.sign(excess)) return null;
  return {
    tie: premium % excess === 0 ? Math.abs(premium / excess) : null,
    flip: Math.floor(Math.abs(premium / excess)) + 1,
    leader: premium > 0 ? a : b,
  };
}

export function budgetTrial(offer: InlineOffer, limit: number, extra: number, claims: number) {
  if (
    ![limit, extra].every((n) => Number.isFinite(n) && n >= 0 && n <= 100_000_000) ||
    !Number.isInteger(claims) ||
    claims < 0 ||
    claims > 12 ||
    metricValue(offer, "monthlyZar") === null
  )
    return null;
  const excess = offer.category === "insurance" ? metricValue(offer, "excessZar") : null;
  if (claims && excess === null) return null;
  const recurring = toCents(offer.monthlyZar) + toCents(extra);
  let events = claims * toCents(excess ?? 0);
  const plan = percentagePlan(offer);
  if (claims && plan?.excess.kind === "percent") {
    // Only recover a whole-rand purchase price when the first excess identifies
    // it exactly and the published premium matches the displayed offer.
    const firstPct = plan.excess.byClaim[0];
    if (firstPct < 1 || !Number.isInteger(firstPct)) return null;
    const value = toCents(excess!) / firstPct;
    if (insuranceMonthlyCents(plan, value) !== toCents(offer.monthlyZar)) return null;
    const total = claimExcessCents(plan, value, claims);
    if (total === null) return null;
    events = total;
  }
  return {
    monthly: toZar(recurring),
    left: toZar(toCents(limit) - recurring),
    events: toZar(events),
    annual: offer.category === "insurance" ? toZar(recurring * 12 + events) : null,
  };
}
