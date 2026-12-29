import { expect, it } from "vitest";
import {
  comparePersonalLines,
  proportionalLossCents,
  type PersonalLinesPolicy as Policy,
  type PersonalLinesRequest as Request,
} from "@/lib/engine/personal-lines";

// Synthetic calculation inputs only. No named carrier, receipt or live pricing.
type Kind = Policy["assets"][number]["kind"];
function plan(...kinds: Kind[]): Policy {
  const assets = kinds.map((kind) => ({ assetId: kind, kind }));
  return {
    issuer: "test",
    reference: kinds.join("-"),
    riskRevision: "r1",
    start: "2027-01-01",
    issuedAt: 10,
    expiresAt: 30,
    assets: assets.map((a) => ({
      ...a,
      termsKey: "same-terms",
      sumInsuredCents: 1000000,
      valuation:
        a.kind === "building" ? "rebuild" : a.kind === "contents" ? "replacement" : "retail",
      perils: ["fire", "theft"],
      excesses: [{ peril: "fire", stacking: "sum", components: [{ kind: "fixed", cents: 5000 }] }],
    })),
    incidentRule: "per_asset",
    upfrontCents: 0,
    billing: { kind: "monthly" },
    price: {
      items: assets.map((a) => ({ ...a, premiumCents: 9900, sasriaCents: 100 })),
      policyFeeCents: 0,
      discountCents: 0,
      totalCents: 10000 * kinds.length,
    },
  };
}
function request(...kinds: Kind[]): Request {
  return {
    riskRevision: "r1",
    start: "2027-01-01",
    assets: kinds.map((kind) => ({ assetId: kind, kind })),
    incident: { peril: "fire", affected: kinds.map((assetId) => ({ assetId })) },
  };
}
const compare = (p: Policy, q: Policy, ask = request("car")) =>
  comparePersonalLines(ask, [p], [q], 20);
it("counts policy charges once, preserves discounts and compares a bundle against independent policies", () => {
  const bundle = plan("car", "building", "contents");
  bundle.price.policyFeeCents = 500;
  bundle.price.discountCents = 1000;
  bundle.price.totalCents = 29500;
  bundle.upfrontCents = 101;
  bundle.incidentRule = "highest";
  bundle.assets[0].excesses[0].components.push({ kind: "fixed", cents: 2000 });
  const result = comparePersonalLines(
    request("building", "car", "contents"),
    [bundle],
    [plan("contents"), plan("building"), plan("car")],
    20,
  );
  expect(result).toEqual({
    status: "simulation",
    displayEligible: false,
    A: {
      annualCents: 354101,
      monthlyEquivalentCents: 29508,
      excessCents: 7000,
      withExcessCents: 361101,
    },
    B: {
      annualCents: 360000,
      monthlyEquivalentCents: 30000,
      excessCents: 15000,
      withExcessCents: 375000,
    },
    annualDifferenceCents: 5899,
    withExcessDifferenceCents: 13899,
  });
});
it("keeps two cars distinct even if the price rows arrive in reverse order", () => {
  const ask = request("car", "car"),
    bundle = plan("car", "car"),
    other = plan("car");
  ask.assets[1].assetId =
    bundle.assets[1].assetId =
    bundle.price.items[1].assetId =
    other.assets[0].assetId =
    other.price.items[0].assetId =
      "second";
  other.reference = "second";
  ask.incident = { peril: "fire", affected: [{ assetId: "second" }] };
  bundle.assets[1].excesses[0].components = [{ kind: "fixed", cents: 7000 }];
  bundle.price.items.reverse();
  expect(comparePersonalLines(ask, [bundle], [other, plan("car")], 20)).toMatchObject({
    annualDifferenceCents: 0,
    withExcessDifferenceCents: -2000,
  });
});
it("supports renters, exact annual cents and a change of cost advantage after a claim", () => {
  const a = plan("contents"),
    b = plan("contents");
  b.billing = { kind: "annual" };
  b.price.items[0].premiumCents = 120001;
  b.price.totalCents = 120101;
  b.assets[0].excesses[0].components = [{ kind: "fixed", cents: 0 }];
  expect(compare(a, b, request("contents"))).toMatchObject({
    B: { annualCents: 120101, monthlyEquivalentCents: 10008, excessCents: 0 },
    annualDifferenceCents: 101,
    withExcessDifferenceCents: -4899,
  });
});
it("sums an explicitly complete irregular year instead of repeating the deposit", () => {
  const p = plan("car");
  p.billing = {
    kind: "schedule",
    completeYear: true,
    payments: [
      { day: 0, cents: 10000 },
      { day: 180, cents: 78001 },
    ],
  };
  p.upfrontCents = 1200;
  expect(compare(p, plan("car"))).toMatchObject({ A: { annualCents: 89201 } });
  for (const day of [365, 0]) {
    p.billing.payments[1].day = day;
    expect(compare(p, plan("car"))).toMatchObject({ reason: "invalid_schedule" });
  }
  p.billing.payments[1].day = 180;
  p.billing.payments[0].cents = 1;
  expect(compare(p, plan("car"))).toMatchObject({ reason: "invalid_schedule" });
});
it("requires the exact expected asset set, including separate contents", () => {
  const ask = request("car", "contents"),
    bundle = plan("car", "contents");
  for (const incorrect of [
    [plan("car")],
    [plan("car", "building")],
    [bundle, plan("car")],
    [bundle, bundle],
  ])
    expect(comparePersonalLines(ask, incorrect, [bundle], 20)).toMatchObject({
      status: "unavailable",
    });
  expect(compare(bundle, bundle)).toMatchObject({ reason: "incomplete_selection" });
  const bad = plan("car");
  bad.price.items[0].kind = "building";
  expect(compare(bad, plan("car"))).toMatchObject({ reason: "item_mismatch" });
});
it("suppresses comparisons across risk revisions, changed cover or stale terms", () => {
  const a = plan("car");
  for (const change of [
    { riskRevision: "old" },
    { start: "2027-01-02" },
    { expiresAt: 20 },
    { issuedAt: 21 },
  ])
    expect(compare(a, { ...a, ...change })).toMatchObject({ status: "unavailable" });
  for (const change of [
    { valuation: "market" as const },
    { sumInsuredCents: 200000 },
    { termsKey: "other-security" },
    { perils: ["fire"] },
  ]) {
    const b = plan("car");
    Object.assign(b.assets[0], change);
    expect(compare(a, b)).toEqual({ status: "unavailable", reason: "different_cover" });
  }
  const b = plan("car");
  b.assets[0].perils.reverse();
  expect(compare(a, b)).toMatchObject({ annualDifferenceCents: 0 });
});
it("blocks a broken component sum, unrecognised period, invalid valuation or absent billing field", () => {
  const changes: ((p: Policy) => void)[] = [
    (p) => p.price.totalCents++,
    (p) => (p.price.items[0].sasriaCents = -1),
    (p) => (p.assets[0].valuation = "replacement"),
    (p) => p.assets[0].perils.push("fire"),
    (p) => Reflect.deleteProperty(p, "billing"),
    (p) => Object.assign(p, { billing: { kind: "unknown" } }),
  ];
  for (const change of changes) {
    const p = plan("car");
    change(p);
    expect(compare(p, plan("car"))).toMatchObject({ status: "unavailable" });
  }
});
it("withholds joint claim costs if incident stacking or a covered excess is unclear", () => {
  const a = plan("building", "contents"),
    b = plan("building", "contents");
  const ask = request("building", "contents");
  a.incidentRule = null;
  expect(compare(a, b, ask)).toMatchObject({
    A: { annualCents: 240000, excessCents: null },
    withExcessDifferenceCents: null,
  });
  ask.incident!.affected.pop();
  expect(compare(a, b, ask)).toMatchObject({ A: { excessCents: 5000 } });
  ask.incident!.peril = "theft";
  expect(compare(a, b, ask)).toMatchObject({
    A: { excessCents: null },
    withExcessDifferenceCents: null,
  });
  delete ask.incident;
  expect(compare(a, b, ask)).toMatchObject({ A: { withExcessCents: null } });
});
it("calculates explicitly stacked excesses on the right basis with floor, cap and cent rounding", () => {
  const a = plan("car"),
    ask = request("car"),
    rule = a.assets[0].excesses[0];
  rule.components.push({
    kind: "percentage",
    basis: "loss",
    basisPoints: 1000,
    minCents: 100,
    maxCents: 10000,
  });
  expect(compare(a, plan("car"), ask)).toMatchObject({ A: { excessCents: null } });
  for (const [loss, total] of [
    [10, 5100],
    [10005, 6001],
    [200000, 15000],
  ]) {
    ask.incident!.affected[0].lossCents = loss;
    expect(compare(a, plan("car"), ask)).toMatchObject({ A: { excessCents: total } });
  }
  rule.stacking = "highest";
  rule.components[1] = {
    kind: "percentage",
    basis: "insured",
    basisPoints: 200,
    minCents: 0,
    maxCents: null,
  };
  expect(compare(a, plan("car"), ask)).toMatchObject({ A: { excessCents: 20000 } });
});
it("applies average only when explicitly requested, with exact rounding before excess", () => {
  expect(proportionalLossCents(2000000, 5000000, 10000000)).toBe(1000000);
  expect(proportionalLossCents(3, 5, 10)).toBe(2);
  expect(proportionalLossCents(300, 1100, 1000)).toBe(300);
  expect(proportionalLossCents(9999999999, 9999999999, 10000000000)).toBe(9999999998);
  expect(() => proportionalLossCents(1, 1, 0)).toThrow();
});
