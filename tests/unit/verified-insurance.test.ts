import { rateRowFacts } from "@/lib/rate-facts";
import { describe, it, expect } from "vitest";
import { checkQuote, quoteFields } from "@/lib/engine/quote-check";
import {
  claimExcessCents,
  policyCost,
  searchInsurance,
  insuranceMonthlyCents,
} from "@/lib/engine/insurance";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { deskChecks, INSURANCE_PRODUCTS } from "@/lib/products";
import { householdTotal } from "@/lib/engine/household";
import { productSource } from "@/lib/categories";

const local = "insurance-quote";
const pair = {
  compare: "1",
  coverA: "100000",
  coverB: "100000",
  billingA: "0",
  billingB: "1",
  premiumA: "100",
  premiumB: "1300.01",
  excessA: "1500",
  excessB: "500",
};
describe("verified policy comparisons", () => {
  it.each(INSURANCE_PRODUCTS)(
    "routes %s cover to local terms without an age estimate",
    (product) => {
      const index = INSURANCE_PRODUCTS.indexOf(product);
      const entries = { ...pair, product: String(index), schedule: "0" };
      expect(deskChecks("Compare " + product + " insurance")).toEqual([local]);
      const fields = quoteFields(local, 2, entries);
      expect(fields.some((f) => f.key === "excessA")).toBe(product !== "life");
      const result = checkQuote(local, entries);
      expect(result.rows.map((r) => r.primary.cents)).toEqual([10000, 10833]);
      expect(result.rows.map((r) => r.annual?.cents)).toEqual([120000, 130001]);
      expect(result.rows.map((r) => r.withClaim?.cents)).toEqual(
        product === "life" ? [undefined, undefined] : [270000, 180001],
      );
      expect(result.note).toContain("Quote A costs R100.01 less");
      const costs = Object.fromEntries(result.rows[1].facts);
      expect(costs["Annual premium"]).toMatchObject({ cents: 130001 });
      if (product === "life") expect(costs["Excess for one claim"]).toBeUndefined();
      else {
        expect(costs["Year with one full excess"]).toMatchObject({ cents: 180001 });
        expect(result.note).toContain("Quote B costs R899.99 less");
      }
      expect(checkQuote(local, { ...entries, coverB: "90000" }).note).not.toContain("less");
    },
  );
  it("keeps missing, invalid, or stale prices unavailable", () => {
    for (const product of INSURANCE_PRODUCTS)
      expect(searchInsurance({ product, sumInsuredZar: 200000, ageYears: 64 }).quotes).toEqual([]);
    expect(
      insuranceMonthlyCents({ ...INSURANCE_PLANS[0], reviewedOn: "2020-01-01" }, 4000),
    ).toBeNull();
    expect(() => checkQuote(local, { ...pair, product: "0", premiumB: "" })).toThrow();
    expect(() => policyCost(0, false, 0)).toThrow();
    expect(() => policyCost(10, true, -1)).toThrow();
    expect(deskChecks("Compare medical aid and car insurance")).toEqual([]);
    const budget = householdTotal({
      adults: 1,
      children: 0,
      monthlyBudgetZar: 4000,
      insurance: { product: "car", sumInsuredZar: 150000, ageYears: 35 },
    });
    expect(budget.unpriced.some((p) => p.category === "insurance")).toBe(true);
    expect(budget.parts.some((p) => p.category === "insurance")).toBe(false);
  });
  it("charges the published band, then each applicable damage excess once", () => {
    const lookup = (sumInsuredZar: number) =>
      searchInsurance({ product: "phone", sumInsuredZar }).quotes[0];
    expect(
      [1, 250, 251, 500, 501, 1000, 1001, 2000, 2001, 3500, 3501, 5000, 5001, 8000].map(
        (n) => lookup(n)?.monthlyPremiumZar,
      ),
    ).toEqual([12, 12, 20, 20, 35, 35, 55, 55, 95, 95, 143, 143, 215, 215]);
    for (const n of [0, 250.5, 8001]) expect(lookup(n)).toBeUndefined();
    expect([0, 1, 2, 3, 4].map((n) => claimExcessCents(INSURANCE_PLANS[0], 4000, n))).toEqual([
      0,
      40000,
      120000,
      240000,
      null,
    ]);
    const [device] = checkQuote(local, { product: "4", schedule: "1", purchase: "4000" }).rows;
    expect(device.withClaim).toEqual(Object.fromEntries(device.facts)["Year with 1 damage claim"]);
    expect(device.annual?.cents).toBe(171600);
    const facts = rateRowFacts("ackermans-phone");
    expect(facts.filter((f) => f.value.endsWith(" a month"))).toHaveLength(7);
    expect(facts).toContainEqual({ label: "Reviewed", value: "28 Dec 2026" });
    expect(device.source?.url).toContain("ackermans.co.za");
    expect(Object.fromEntries(device.facts)["Year with 3 damage claims"]).toMatchObject({
      cents: 411600,
    });
    expect(productSource("insurance", "check.insurance-quote.x-phone.0.14300")).toBe(
      "Published provider schedule",
    );
    expect(productSource("insurance", "check.insurance-quote.x-phone-quoted.0.14300")).toBe(
      "User-supplied insurer quote",
    );
  });
});
