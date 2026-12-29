import type { Scenario } from "@/lib/insurers/rehearsal/workflow";
import type { PersonalLinesPolicy } from "@/lib/engine/personal-lines";

// Separately authored synthetic schedule. Use only the test case identity
// and product list, never the receipt, requested price or selected terms.
export function expectedSchedule(s: Scenario) {
  const kinds = s.assets.map((a) => a.kind);
  const policy: PersonalLinesPolicy = {
    issuer: "fictional",
    reference: "private-quote-" + s.run,
    riskRevision: "r1",
    start: "2027-01-01",
    issuedAt: 10,
    expiresAt: 30,
    billing: { kind: "monthly" },
    upfrontCents: 0,
    incidentRule: "highest",
    price: {
      items: kinds.map((kind, i) => ({
        assetId: "asset-" + i,
        kind,
        premiumCents: 9900,
        sasriaCents: 100,
      })),
      totalCents: 10000 * kinds.length,
      policyFeeCents: 0,
      discountCents: 0,
    },
    assets: kinds.map((kind, i) => ({
      assetId: "asset-" + i,
      kind,
      termsKey: "example",
      valuation: ({ car: "retail", building: "rebuild", contents: "replacement" } as const)[kind],
      sumInsuredCents: (10 + i) * 100000,
      perils: ["fire"],
      excesses: [{ peril: "fire", stacking: "sum", components: [{ kind: "fixed", cents: 5000 }] }],
    })),
  };
  return {
    application: "private-app",
    edition: "v1",
    revision: "q1",
    status: "active",
    bindings: kinds.map((kind, i) => ({
      assetId: "asset-" + i,
      kind,
      code: "test-" + kind,
      item: "private-item-" + i,
    })),
    policy,
  };
}
