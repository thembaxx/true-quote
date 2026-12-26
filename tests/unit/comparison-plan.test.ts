import { describe, expect, it } from "vitest";
import { comparisonPlan } from "@/lib/comparison-plan";

const family = "2 adults and 2 children aged 7 and 9";
const initial = `What will everything cost our household a month in total? We have ${family}, monthly income R45 000.`;
const mixed = `Compare medical aid for ${family} and car insurance for a car worth R250 000, I am 40`;
const members = { adults: 2, children: 2, childAges: [7, 9] };
const loan =
  "Compare phone insurance for a phone worth R12 000 and a personal loan of R80 000 over 36 months, I earn R45 000 a month.";
describe("multi-product comparison plans", () => {
  it("distinguishes an income-based estimate from an explicit spending limit", () => {
    expect(comparisonPlan([initial])?.calls).toEqual([
      {
        tool: "planHousehold",
        args: { ...members, monthlyBudgetZar: 13500, suggestedBudget: true },
      },
    ]);
    expect(
      comparisonPlan([
        initial,
        "Make that 3 adults.",
        "Our monthly budget is now R10 000.",
        "What if we need 6 GP visits a year?",
      ])?.calls,
    ).toEqual([
      {
        tool: "planHousehold",
        args: { ...members, adults: 3, monthlyBudgetZar: 10000, gpVisitsPerYear: 6 },
      },
    ]);
  });
  it("keeps the driver's age on insurance and replaces child ages together", () => {
    expect(
      comparisonPlan([
        mixed,
        "We now have 1 child aged 12.",
        "Change the insured value to R260 000.",
      ])?.calls,
    ).toEqual([
      { tool: "searchMedicalPlans", args: { adults: 2, children: 1, childAges: [12] } },
      {
        tool: "searchInsuranceQuotes",
        args: { product: "car", sumInsuredZar: 260000, ageYears: 40 },
      },
    ]);
  });
  it("retains a revised principal when the term changes and drops the phone on request", () => {
    expect(
      comparisonPlan([
        loan,
        "Change the loan amount to R60 000.",
        "Change the term to 24 months.",
        "Just show the loan.",
      ])?.calls,
    ).toEqual([{ tool: "calculateCreditOptions", args: { principalZar: 60000, termMonths: 24 } }]);
  });
  it.each([
    [mixed, "Make that R350 000."],
    [mixed, "How does insurance work?", "Change the insured value to R150 000."],
    [mixed, "Make that 8 adults."],
    [mixed, "Change the insured value to R300 000 but keep the car cover unchanged."],
    [mixed, "We now have 3 children aged 7 and 9."],
    [initial, "Use 30 GP visits a year."],
    [loan, "Change the term to 120 months."],
    [mixed.replace("I am 40", "")],
    [mixed + " and life insurance worth R1 million"],
    [loan + " Don't use that loan. My budget is R4 000."],
    [initial.replace("R45 000", "R45 000 or R60 000")],
    [mixed.replace("car insurance", "car insurance and funeral cover")],
  ])("declines an ambiguous or unsupported replay %s", (...texts) => {
    expect(comparisonPlan(texts)).toBeNull();
  });
});
