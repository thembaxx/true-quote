// The full-year handoff: confirmed inputs carry over, an explicit zero stays a
// zero, a missing input takes the engine default and is shown, the rebuilt
// request validates against the tool schema, and both named plans must be in
// the returned offers before they are compared. Pure logic, no model.
import { describe, expect, it } from "vitest";
import {
  annualEligibility,
  bothOfferIdsPresent,
  composeAnnualRerun,
  confirmedAnnualInputs,
} from "@/lib/annual-handoff";
import type { InlineOffer } from "@/lib/inline-result";

const call = {
  tool: "planMedicalYear",
  inputs: {
    children: 2,
    childAges: [8, 8],
    adults: 2,
    gpVisitsPerYear: 9,
    specialistVisitsPerYear: 2,
    admissionsPerYear: 0,
    chronicMonthlyZar: 1234,
  },
};

const offer = (productId: string): InlineOffer => ({
  productId,
  category: "medical",
  provider: "Scheme",
  name: "Plan",
  monthlyZar: 1000,
  finePrintCatch: "Catch.",
});

describe("confirmedAnnualInputs", () => {
  it("reads the confirmed inputs from a planMedicalYear call", () => {
    const confirmed = confirmedAnnualInputs(call);
    expect(confirmed).toMatchObject({
      children: 2,
      childAges: [8, 8],
      adults: 2,
      gpVisitsPerYear: 9,
      chronicMonthlyZar: 1234,
    });
  });

  it("fills a missing mix from the engine default but keeps an explicit zero", () => {
    const zero = confirmedAnnualInputs({
      tool: "planMedicalYear",
      inputs: { children: 2, gpVisitsPerYear: 0 },
    });
    expect(zero?.gpVisitsPerYear).toBe(0);
    expect(zero?.specialistVisitsPerYear).toBe(2);
    expect(zero?.admissionsPerYear).toBe(0);
    const missing = confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { children: 2 } });
    expect(missing?.gpVisitsPerYear).toBe(4);
  });

  it("refuses another tool or an input the schema rejects", () => {
    expect(
      confirmedAnnualInputs({ tool: "searchMedicalPlans", inputs: { children: 2 } }),
    ).toBeNull();
    expect(confirmedAnnualInputs(undefined)).toBeNull();
    expect(confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { children: 99 } })).toBeNull();
  });
});

describe("composeAnnualRerun", () => {
  it.each([0, 7, 24])("changes only the count to %i", (visits) => {
    const inputs = {
      ...call.inputs,
      maxMonthlyBudgetZar: 3456.78,
      chronicMonthlyZar: 1234.56,
      providers: ["Bonitas"],
      tiers: ["hospital-only"],
      limit: 2,
      ageYears: 50,
      creditableCoverYears: 10,
    };
    const base = confirmedAnnualInputs({ ...call, inputs })!;
    expect(composeAnnualRerun(base, visits)).toEqual({ ...inputs, gpVisitsPerYear: visits });
    expect(base.gpVisitsPerYear).toBe(9);
  });
  it.each([-1, 1.5, 25])("refuses %i", (visits) =>
    expect(composeAnnualRerun(confirmedAnnualInputs(call)!, visits)).toBeNull(),
  );

  it.each([0, 0.56])("preserves an explicit money boundary of R%i", (amount) => {
    const base = confirmedAnnualInputs({
      ...call,
      inputs: { ...call.inputs, chronicMonthlyZar: amount, maxMonthlyBudgetZar: amount },
    })!;
    expect(composeAnnualRerun(base, 7)).toMatchObject({
      chronicMonthlyZar: amount,
      maxMonthlyBudgetZar: amount,
      gpVisitsPerYear: 7,
    });
  });
});

describe("both plans present before comparing", () => {
  const offers = [offer("plan-a"), offer("plan-b")];

  it("requires both named IDs in the returned offers", () => {
    expect(bothOfferIdsPresent(offers, ["plan-a", "plan-b"])).toBe(true);
    expect(bothOfferIdsPresent(offers, ["plan-a", "plan-c"])).toBe(false);
    expect(bothOfferIdsPresent(offers, ["plan-a"])).toBe(false);
  });

  it("distinguishes a plan outside the results from an unavailable one", () => {
    const knownA = "bonitas-bonstart-plus";
    const knownB = "medihelp-medmove";
    // Both known and present → comparable.
    expect(annualEligibility([offer(knownA), offer(knownB)], [knownA, knownB])).toBe("comparable");
    // A known plan this limited result omitted is outside the results.
    expect(annualEligibility([offer(knownA)], [knownA, knownB])).toBe("outside-results");
    // A plan no table knows is unavailable.
    expect(annualEligibility([offer(knownA), offer(knownB)], [knownA, "not-a-plan"])).toBe(
      "unavailable",
    );
  });
});
