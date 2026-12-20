// The spend-against-stated-budget positions. No stated budget means no
// marker at all: the bar must never invent a limit to measure against.
import { describe, expect, it } from "vitest";
import { budgetMarker } from "@/lib/budget-marker";

describe("budgetMarker", () => {
  it("renders nothing without a stated budget or a priced figure", () => {
    expect(budgetMarker(2000, undefined)).toBeNull();
    expect(budgetMarker(undefined, 3000)).toBeNull();
    expect(budgetMarker(2000, 0)).toBeNull();
    expect(budgetMarker(-1, 3000)).toBeNull();
  });
  it("places the budget marker at the edge when spend is under it", () => {
    const marker = budgetMarker(2000, 3000);
    expect(marker).toMatchObject({ deltaZar: 1000, withinBudget: true, markerPct: 100 });
    expect(marker?.fillPct).toBeCloseTo(66.667, 3);
  });
  it("shows how far an over-budget spend runs past the marker", () => {
    const marker = budgetMarker(4000, 3000);
    expect(marker).toMatchObject({ deltaZar: -1000, withinBudget: false, fillPct: 100 });
    expect(marker?.markerPct).toBe(75);
  });
  it("is exactly at budget when spend equals it", () => {
    expect(budgetMarker(3000, 3000)).toMatchObject({ deltaZar: 0, withinBudget: true });
  });
});
