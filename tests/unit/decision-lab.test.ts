import { it, expect } from "vitest";
import {
  budgetTrial,
  claimThreshold,
  sharedMetrics,
  rankOptions,
  switching,
} from "@/lib/decision-lab";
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

it("keeps monthly bills and claim costs separate and rejects incomplete trials", () => {
  expect(budgetTrial(b, 12.01, 2, 2)).toEqual({
    monthly: 12,
    left: 0.01,
    events: 0.24,
    annual: 144.24,
  });
  expect(budgetTrial(a, 0, 0, 0)?.left).toBe(-10.01);
  expect(budgetTrial({ ...a, attributes: {} }, 10, 0, 1)).toBeNull();
  expect(budgetTrial({ ...a, category: "credit" }, 10, 0, 0)?.annual).toBeNull();
  for (const claims of [-1, 13, 1.5, NaN]) expect(budgetTrial(a, 1, 0, claims)).toBeNull();
  expect(budgetTrial(a, Infinity, 0, 0)).toBeNull();
});

it("uses the scheduled damage excess for each covered phone claim", () => {
  const phone = {
    ...a,
    productId: "ackermans-phone",
    monthlyZar: 143,
    attributes: { excessZar: 400.1 },
  };
  expect(budgetTrial(phone, 200, 0, 2)?.events).toBe(1200.3);
  expect(budgetTrial(phone, 200, 0, 3)?.annual).toBe(4116.6);
  expect(budgetTrial(phone, 200, 0, 4)).toBeNull();
  expect(budgetTrial({ ...phone, monthlyZar: 95 }, 200, 0, 2)).toBeNull();
  expect(claimThreshold(phone, b)).toBeNull();
});
