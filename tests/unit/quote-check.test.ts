import { describe, it, expect } from "vitest";
import { checkQuote } from "@/lib/engine/quote-check";
import { quoteChecks } from "@/lib/products";
import { toolsForText } from "@/lib/requirements";
import { groupSavedQuotes } from "@/lib/saved-quotes";

describe("quote checks", () => {
  it.each([
    ["Car loan for R300 000", "vehicle-finance"],
    ["Finance my car", "vehicle-finance"],
    ["No deposit car loan", "vehicle-finance"],
    ["Debt consolidation loan", "debt-consolidation"],
    ["Funeral insurance", "funeral-cover"],
    ["Gap cover", "gap-cover"],
  ])("keeps %s out of indicative pricing", (ask, kind) => {
    expect(quoteChecks(ask)).toEqual([kind]);
    expect(toolsForText(ask)).toEqual([]);
  });
  it("preserves unrelated comparisons and respects negation", () => {
    expect(quoteChecks("No gap cover, just medical aid")).toEqual([]);
    expect(quoteChecks("funeral cover and gap cover")).toEqual(["funeral-cover", "gap-cover"]);
    expect(toolsForText("vehicle finance and car insurance")).toEqual(["searchInsuranceQuotes"]);
  });
  const car = {
    price: "12000",
    deposit: "2000",
    rate: "0",
    balloon: "4000",
    term: "12",
    monthly: "20",
    fees: "100",
  };
  it("separates upfront amounts, final residual and fees", () => {
    const [a, b] = checkQuote("vehicle-finance", car).rows;
    expect(a.primary.cents).toBe(52000);
    expect(Object.fromEntries(a.facts)).toMatchObject({
      "Last payment": { cents: 452000 },
      "Total repayable incl. fees": { cents: 1034000 },
      "Including deposit": { cents: 1234000 },
    });
    expect(Object.fromEntries(b.facts)["Total repayable incl. fees"]).toEqual({
      basis: "total",
      cents: 1034000,
    });
  });
  it("charges interest on the deferred principal", () => {
    const [a, b] = checkQuote("vehicle-finance", {
      ...car,
      rate: "12",
      term: "2",
      monthly: "0",
      fees: "0",
    }).rows;
    expect(a.primary.cents).toBe(308507);
    expect(Object.fromEntries(a.facts)["Last payment"]).toEqual({ basis: "final", cents: 708508 });
    expect(a.primary.cents).toBeLessThan(b.primary.cents);
  });
  it.each([
    { balloon: "10000" },
    { deposit: "12000" },
    { rate: "" },
    { term: "1.5" },
    { price: "NaN" },
    { fees: "-1" },
    { price: "1 2" },
  ])("rejects invalid agreement %o", (bad) => {
    expect(() => checkQuote("vehicle-finance", { ...car, ...bad })).toThrow();
  });
  const current = {
    settlement0: "1200",
    payment0: "150",
    remaining0: "10",
    settlement1: "2400",
    payment1: "300",
    remaining1: "10",
    principal: "3600",
    newPayment: "250",
    term: "20",
    fees: "50",
  };
  it("exposes a higher total even with a lower monthly payment", () => {
    const [row] = checkQuote("debt-consolidation", current).rows;
    expect(row.condition).toContain("R550 more");
    expect(row.primary.cents).toBe(25000);
    expect(() => checkQuote("debt-consolidation", { ...current, principal: "3500" })).toThrow(
      /settle exactly/,
    );
  });
  it.each([
    [18, 101, 4],
    [39, 101, 4],
    [40, 159, 4],
    [59, 159, 4],
    [60, 207, 3],
    [69, 207, 3],
    [70, 308, 1],
    [74, 308, 1],
  ])("uses Affinity age %i without inventing missing bands", (age, rate, count) => {
    const rows = checkQuote("funeral-cover", { age: String(age), extra: "1" }).rows;
    expect(rows).toHaveLength(count);
    expect(rows[0].primary.cents).toBe((rate + 65) * 100);
  });
  it.each([
    [35, 0, [275, 363, 529]],
    [36, 0, [352, 363, 529]],
    [64, 1, [352, 439, 650]],
    [65, 1, [692, 768, 1049]],
    [65, 0, [692, 768, 858]],
  ])("maps Stratum age %i and family flag %i", (age, family, expected) => {
    expect(
      checkQuote("gap-cover", { age: String(age), family: String(family) }).rows.map(
        (r) => r.primary.cents / 100,
      ),
    ).toEqual(expected);
  });
  it("separates differing products, ages and scenarios on the shelf", () => {
    const saved = [
      "naked-car",
      "santam-car",
      "naked-phone",
      "check.gap-cover.a-gap.Compact",
      "check.gap-cover.a-gap.Elite",
      "check.gap-cover.b-gap.Compact",
    ].map((productId) => ({
      category: "insurance" as const,
      productId,
      provider: "test",
      name: "test",
      monthlyZar: 10,
      savedAt: 1,
    }));
    expect(groupSavedQuotes(saved).map((g) => g.quotes.length)).toEqual([2, 1, 2, 1]);
  });
});

it("pins each published funeral premium by benefit at the age boundaries", () => {
  for (const [age, premiums] of [
    ["39", [101, 181, 255, 420]],
    ["59", [159, 239, 330, 521]],
    ["69", [207, 351, 479]],
    ["74", [308]],
  ] as const) {
    const rows = checkQuote("funeral-cover", { age, extra: "0" }).rows;
    expect(rows.map((row) => row.primary.cents / 100)).toEqual(premiums);
  }
});
it("checks benefits and premium columns even if their order by cost changes", () => {
  for (const [age, family, premiums] of [
    ["35", "0", [363, 275, 529]],
    ["36", "0", [363, 352, 529]],
    ["35", "1", [439, 352, 650]],
    ["64", "1", [439, 352, 650]],
    ["65", "0", [692, 768, 858]],
    ["65", "1", [692, 768, 1049]],
  ] as const) {
    const rows = checkQuote("gap-cover", { age, family }).rows;
    expect(Object.fromEntries(rows.map((row) => [row.name, row.primary.cents / 100]))).toEqual({
      "Compact 300": premiums[0],
      "Meridian 400": premiums[1],
      "Elite 500": premiums[2],
    });
  }
});
