// The shared GP pair resolver and outcome wording. The engine in
// engine/explore.ts stays the source of truth for every figure; these checks
// lock the pair rules, the shared switch/tie/identical wording, and the
// launch gates (reverse pair order flips the label, ties stay ties, costs stay
// with their products, every whole count agrees with the engine).
import { describe, expect, it } from "vitest";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { compareGp, MAX_GP_VISITS, visitCurve } from "@/lib/engine/explore";
import type { InlineOffer } from "@/lib/inline-result";
import { describeGpOutcome, offerSeriesLabel, resolveGpPair } from "@/lib/gp-comparison";

const BONITAS = "bonitas-bonstart-plus"; // lowest GP share (8000)
const MOMENTUM = "momentum-evolve"; // highest GP share (75000)
const BESTMED = "bestmed-beat1"; // ties momentum's GP share

function offer(productId: string, monthlyZar: number): InlineOffer {
  const plan = MEDICAL_PLANS.find((p) => p.id === productId);
  return {
    productId,
    category: "medical",
    provider: plan?.scheme ?? "Unknown scheme",
    name: plan?.plan ?? "Unknown plan",
    monthlyZar,
    finePrintCatch: plan?.finePrintCatch ?? "Check the terms.",
  };
}

const CREDIT_OFFER: InlineOffer = {
  productId: "test-loan",
  category: "credit",
  provider: "Test Lender",
  name: "Test Loan",
  monthlyZar: 1000,
  finePrintCatch: "Initiation fee applies.",
};

describe("resolveGpPair", () => {
  const offers = [offer(BONITAS, 1000), offer(MOMENTUM, 1000), offer(BESTMED, 1000)];

  it("defaults to the selected plan and the next eligible one", () => {
    const result = resolveGpPair(offers, { firstId: BONITAS });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pair.map((o) => o.productId)).toEqual([BONITAS, MOMENTUM]);
  });

  it("lets an explicit second selection win over the next result", () => {
    const result = resolveGpPair(offers, { firstId: BONITAS, secondId: BESTMED });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pair.map((o) => o.productId)).toEqual([BONITAS, BESTMED]);
  });

  it("never substitutes the next result for a named plan that is absent", () => {
    expect(resolveGpPair(offers, { firstId: BONITAS, secondId: "not-a-plan" })).toEqual({
      ok: false,
      reason: "missing_second",
    });
  });

  it("refuses a plan paired with itself and a blocked plan", () => {
    expect(resolveGpPair(offers, { firstId: BONITAS, secondId: BONITAS })).toEqual({
      ok: false,
      reason: "same_product",
    });
    expect(resolveGpPair(offers, { blocked: new Set(["*"]) })).toEqual({
      ok: false,
      reason: "missing_first",
    });
  });

  it("skips a blocked plan when choosing the default second", () => {
    const result = resolveGpPair(offers, { firstId: BONITAS, blocked: new Set([MOMENTUM]) });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pair.map((o) => o.productId)).toEqual([BONITAS, BESTMED]);
  });

  it("reports a missing catch instead of comparing", () => {
    const noCatch = [{ ...offers[0], finePrintCatch: "  " }, offers[1]];
    expect(resolveGpPair(noCatch)).toEqual({ ok: false, reason: "missing_catch" });
  });

  it("excludes non-medical offers from the eligible pair", () => {
    const mixed = [offers[0], CREDIT_OFFER, offers[1]];
    const result = resolveGpPair(mixed, { firstId: BONITAS });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pair.map((o) => o.productId)).toEqual([BONITAS, MOMENTUM]);
  });
});

describe("describeGpOutcome", () => {
  it("reports a pair the engine cannot compare", () => {
    const outcome = describeGpOutcome(offer("not-a-plan", 1000), offer(MOMENTUM, 1000), 0);
    expect(outcome.kind).toBe("missing");
    expect(outcome.statement).toMatch(/cannot be compared/);
  });

  it("says the measure cannot distinguish identical plans", () => {
    const outcome = describeGpOutcome(offer(MOMENTUM, 1000), offer(BESTMED, 1000), 4);
    expect(outcome.kind).toBe("identical");
    expect(outcome.statement).toMatch(/cannot distinguish/);
  });

  it("names the lower plan from the first unequal count after a tie at zero", () => {
    const outcome = describeGpOutcome(offer(BONITAS, 1000), offer(MOMENTUM, 1000), 0);
    expect(outcome.kind).toBe("tie_then_separation");
    expect(outcome.tie).toBe(0);
    expect(outcome.switchAt).toBeNull();
    expect(outcome.statement).toMatch(/start equal at 0 visits/);
    expect(outcome.statement).toContain(offerSeriesLabel(offer(BONITAS, 1000)));
  });

  it("labels a tie and the first strictly cheaper count separately", () => {
    const a = offer(BONITAS, 1670);
    const b = offer(MOMENTUM, 1000);
    const outcome = describeGpOutcome(a, b, 13);
    expect(outcome.kind).toBe("tie_then_reversal");
    expect(outcome.tie).toBe(12);
    expect(outcome.switchAt).toBe(13);
    expect(outcome.lastBeforeSwitch).toBe(12);
    expect(outcome.statement).toMatch(/Equal cost at 12 visits/);
    expect(outcome.statement).toMatch(/strictly cheaper from 13 visits/);
  });

  it("shows the last count before a reversal that has no whole-count tie", () => {
    const outcome = describeGpOutcome(offer(BONITAS, 1050), offer(MOMENTUM, 1000), 0);
    expect(outcome.kind).toBe("reversal_no_tie");
    expect(outcome.tie).toBeNull();
    expect(outcome.switchAt).toBe(1);
    expect(outcome.lastBeforeSwitch).toBe(0);
    expect(outcome.statement).toMatch(/At 0 visits/);
    expect(outcome.statement).toMatch(/From 1 visit a year/);
  });

  it("says no change in order and never claims always cheaper", () => {
    const outcome = describeGpOutcome(offer(BONITAS, 900), offer(MOMENTUM, 1000), 4);
    expect(outcome.kind).toBe("no_switch");
    expect(outcome.switchAt).toBeNull();
    expect(outcome.statement).toMatch(/No change in order within the tested range/);
    expect(outcome.statement).not.toMatch(/always/i);
  });

  it("keeps costs with their products and flips the label under reverse order", () => {
    const a = offer(BONITAS, 1670);
    const b = offer(MOMENTUM, 1000);
    const forward = describeGpOutcome(a, b, 13);
    const reverse = describeGpOutcome(b, a, 13);
    expect(forward.labels).toEqual([offerSeriesLabel(a), offerSeriesLabel(b)]);
    expect(reverse.labels).toEqual([offerSeriesLabel(b), offerSeriesLabel(a)]);
    // The cheaper product is bonitas either way; the cost stays with it.
    expect(forward.statusText).toContain(offerSeriesLabel(a));
    expect(reverse.statusText).toContain(offerSeriesLabel(a));
    // A tie stays a tie under either order.
    expect(compareGp(a, b, 12)!.first).toBe(compareGp(b, a, 12)!.second);
  });

  it("agrees with the engine at every whole count in the range", () => {
    const a = offer(BONITAS, 1670);
    const b = offer(MOMENTUM, 1000);
    const curve = visitCurve(a, b)!;
    for (let visits = 0; visits <= MAX_GP_VISITS; visits += 1) {
      const outcome = describeGpOutcome(a, b, visits);
      const engine = compareGp(a, b, visits)!;
      expect(outcome.first).toBe(engine.first);
      expect(outcome.second).toBe(engine.second);
      expect(curve[visits]).toBeCloseTo(engine.first - engine.second, 2);
    }
  });
});
