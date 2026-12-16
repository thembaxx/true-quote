import { it, expect } from "vitest";
import { claimThreshold, sharedMetrics, rankOptions, switching } from "@/lib/decision-lab";
import type { InlineOffer } from "@/lib/inline-result";
const a: InlineOffer = {
  category: "insurance",
  name: "A",
  provider: "Fixture",
  productId: "a",
  monthlyZar: 10.01,
  attributes: { excessZar: 0 },
  finePrintCatch: "Exclusions apply",
};
const b = { ...a, name: "B", productId: "b", monthlyZar: 10, attributes: { excessZar: 0.12 } };
it("projects only explicit finite costs in cents", () => {
  expect(switching(10.01, 10, 0.03)?.breakEven).toBe(3);
  expect(switching(10.01, 10, 0.03)?.net(2)).toBe(-0.01);
  expect(switching(10, 10, 0)?.breakEven).toBeNull();
  expect(switching(1, 0, 0)?.breakEven).toBe(0);
  for (const fee of [NaN, -1, Infinity]) expect(switching(1, 1, fee)).toBeNull();
});
it("requires comparable offers and preserves zero excess", () => {
  expect(claimThreshold(a, b)).toEqual({ tie: 1, flip: 2, leader: a });
  expect(claimThreshold(a, { ...b, attributes: {} })).toBeNull();
  expect(sharedMetrics([a, { ...b, category: "credit" }])).toEqual([]);
  expect(sharedMetrics([a, { ...b, finePrintCatch: "" }])).toEqual([]);
  const tied = { ...b, monthlyZar: a.monthlyZar };
  expect(rankOptions([tied, a], ["monthlyZar"])).toEqual([tied, a]);
  expect(rankOptions([tied, a], ["monthlyZar", "excessZar"])).toEqual([a, tied]);
});
