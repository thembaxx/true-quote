// Deterministic intent parsing (plan 037 Stream B): words -> one validated
// tool call with no model, or null (the model keeps the turn). Fail-closed
// cases matter as much as the priced ones: an ambiguous amount must never
// be guessed into a role.

import { describe, expect, it } from "vitest";
import {
  correctedIntent,
  parseIntent,
  randAmountsIn,
  submittedDetailsFromTexts,
  termMonthsIn,
} from "@/lib/intent";
import { cannotBePricedWithTools, networkQuestion } from "@/lib/intake";

describe("single-field follow-ups", () => {
  it.each([
    [
      "Personal loan of R80 000 over 36 months, I earn R45 000 a month",
      "Change the term to 48 months.",
      "calculateCreditOptions",
      { principalZar: 80000, termMonths: 48 },
    ],
    [
      "Home loan of R2 million over 240 months",
      "Use 180 months instead.",
      "calculateHomeLoanOptions",
      { principalZar: 2000000, termMonths: 180 },
    ],
    [
      "I owe R25 000 on my credit card and can pay R2 500 a month",
      "I can pay R3 000 a month instead.",
      "calculateCreditCardOptions",
      { balanceZar: 25000, monthlyPaymentZar: 3000 },
    ],
    [
      "What would a GP visit cost me out of pocket? We have 2 adults and 1 child aged 8.",
      "What if I need 4 GP visits a year?",
      "planMedicalYear",
      { adults: 2, children: 1, childAges: [8], gpVisitsPerYear: 4 },
    ],
  ] as const)("keeps the other details for %s", (ask, edit, tool, args) => {
    expect(correctedIntent([ask, edit])).toMatchObject({ tool, args });
  });

  it.each(["car", "building", "contents", "life", "phone"])("reprices only %s cover", (product) => {
    const age = product === "phone" ? "" : ", I am 40 years old";
    const result = correctedIntent([
      `${product} insurance worth R12 000${age}`,
      "Change the insured value to R14 000.",
      "Make that R15 000.",
    ]);
    expect(result?.tool).toBe("searchInsuranceQuotes");
    expect(result?.args).toEqual({
      product,
      sumInsuredZar: 15000,
      ...(age ? { ageYears: 40 } : {}),
    });
  });

  it("does not bypass an ambiguous or incomplete request", () => {
    for (const ask of [
      "Car insurance",
      "Car insurance worth R40 000",
      "Car insurance and phone insurance worth R40 000, I am 40",
      "A personal loan of R40 000 over 36 months",
    ]) {
      expect(correctedIntent([ask, "Make that R50 000."])).toBeNull();
    }
    expect(
      correctedIntent(["Phone insurance worth R12 000", "Make that R15 000 or R20 000."]),
    ).toBeNull();
  });

  it("explains a network without confirming facility coverage", () => {
    expect(cannotBePricedWithTools("Explain how a hospital network works.")).toBe(false);
    expect(networkQuestion("Explain how a hospital network works. Is Netcare covered?")).toBe(true);
    expect(cannotBePricedWithTools("Which hospitals are covered?")).toBe(true);
    expect(cannotBePricedWithTools("Is Netcare hospital covered on the Bonitas plan?")).toBe(true);
  });
});

it("keeps cents and explicit zero in submitted monetary fields", () => {
  expect(
    submittedDetailsFromTexts(["- chronicMonthlyZar: R1 234.56\n- maxMonthlyBudgetZar: R3,456.78"]),
  ).toMatchObject({ chronicMonthlyZar: 1234.56, maxMonthlyBudgetZar: 3456.78 });
  expect(submittedDetailsFromTexts(["- chronicMonthlyZar: R0.00"])).toMatchObject({
    chronicMonthlyZar: 0,
  });
});
describe("rand amount and term reading", () => {
  it("reads South African amount formats and rejects bare numbers", () => {
    expect(randAmountsIn("car worth R350 000, 2 cars")).toEqual([350000]);
    expect(randAmountsIn("loan of R35,000")).toEqual([35000]);
    expect(randAmountsIn("cover of R1 million")).toEqual([1000000]);
    expect(randAmountsIn("2 adults and 2 children")).toEqual([]);
  });

  it("reads terms in months and years", () => {
    expect(termMonthsIn("over 36 months")).toBe(36);
    expect(termMonthsIn("over 20 years")).toBe(240);
    expect(termMonthsIn("no term stated")).toBeUndefined();
  });

  it("parses submitted detail lines back into tool-input values", () => {
    const parsed = submittedDetailsFromTexts([
      "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- principalZar: R150 000\n- monthlyIncomeZar: R40 000 -> maxMonthlyBudgetZar: R6 000 (budget ceiling only)",
    ]);
    expect(parsed.children).toBe(2);
    expect(parsed.childAges).toEqual([7, 9]);
    expect(parsed.principalZar).toBe(150000);
    expect(parsed.maxMonthlyBudgetZar).toBe(6000);
  });

  it("rejects a fractional annual count instead of truncating it", () => {
    // CodeRabbit (minor): 24.9 must not become 24 and pass schema validation
    // as a different count. Whole counts, including zero, are kept.
    const parsed = submittedDetailsFromTexts([
      "- gpVisitsPerYear: 24.9\n- specialistVisitsPerYear: 2.0\n- admissionsPerYear: 0\n- ageYears: 44",
    ]);
    expect(parsed.gpVisitsPerYear).toBeUndefined();
    expect(parsed.specialistVisitsPerYear).toBe(2);
    expect(parsed.admissionsPerYear).toBe(0);
    expect(parsed.ageYears).toBe(44);
  });
});

describe("parseIntent priced cases", () => {
  it("medical from stated counts, including the Afrikaans corpus phrasing", () => {
    const en = parseIntent(["Compare medical aid for 2 adults and 2 children aged 7 and 9."]);
    expect(en?.tool).toBe("searchMedicalPlans");
    expect(en?.args).toMatchObject({ children: 2, adults: 2, childAges: [7, 9] });

    // Afrikaans corpus phrasing, ages stated without an explicit child count:
    // the count comes from the two stated ages.
    const af = parseIntent([
      "Mediese skema kwotasies asseblief, 2 volwassenes en kinders van 7 en 9",
    ]);
    expect(af?.tool).toBe("searchMedicalPlans");
    expect(af?.args).toMatchObject({ children: 2, adults: 2, childAges: [7, 9] });
  });

  it("medical from submitted detail lines", () => {
    const parsed = parseIntent([
      "Compare medical aid for my household.",
      "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2",
    ]);
    expect(parsed?.tool).toBe("searchMedicalPlans");
    expect(parsed?.args).toMatchObject({ children: 2, adults: 2, childAges: [7, 9] });
  });

  it("planMedicalYear carries the stated care mix through routing", () => {
    const parsed = parseIntent([
      "What would my whole year of medical aid cost?",
      "Details:\n- children: 2\n- childAges: 8, 8\n- adults: 2\n- gpVisitsPerYear: 9\n- specialistVisitsPerYear: 3\n- admissionsPerYear: 1\n- chronicMonthlyZar: R1 200",
    ]);
    expect(parsed?.tool).toBe("planMedicalYear");
    expect(parsed?.args).toMatchObject({
      children: 2,
      adults: 2,
      childAges: [8, 8],
      gpVisitsPerYear: 9,
      specialistVisitsPerYear: 3,
      admissionsPerYear: 1,
      chronicMonthlyZar: 1200,
    });
  });

  it("keeps an explicit zero GP count distinct from a missing one", () => {
    const zero = parseIntent([
      "What would my whole year of medical aid cost?",
      "Details:\n- children: 2\n- gpVisitsPerYear: 0",
    ]);
    expect(zero?.tool).toBe("planMedicalYear");
    expect(zero?.args.gpVisitsPerYear).toBe(0);
    const missing = parseIntent([
      "What would my whole year of medical aid cost?",
      "Details:\n- children: 2",
    ]);
    expect(missing?.tool).toBe("planMedicalYear");
    expect(missing?.args.gpVisitsPerYear).toBeUndefined();
  });

  it("insurance anchored to its role, car and life", () => {
    const car = parseIntent(["Car insurance for my Toyota Corolla worth R350 000, I am 41"]);
    expect(car?.tool).toBe("searchInsuranceQuotes");
    expect(car?.args).toMatchObject({ product: "car", sumInsuredZar: 350000, ageYears: 41 });

    const life = parseIntent(["Life insurance for R1 million cover, age 35"]);
    expect(life?.tool).toBe("searchInsuranceQuotes");
    expect(life?.args).toMatchObject({ product: "life", sumInsuredZar: 1000000, ageYears: 35 });
  });

  it("personal loan and home loan principal plus term", () => {
    const loan = parseIntent(["I want a personal loan of R150 000 over 36 months"]);
    expect(loan?.tool).toBe("calculateCreditOptions");
    expect(loan?.args).toMatchObject({ principalZar: 150000, termMonths: 36 });

    const home = parseIntent(["Compare home loan options for R2 500 000 over 20 years"]);
    expect(home?.tool).toBe("calculateHomeLoanOptions");
    expect(home?.args).toMatchObject({ principalZar: 2500000, termMonths: 240 });
  });

  it("credit card limit wanted, and payoff with both figures", () => {
    const limit = parseIntent(["I want a credit card with a credit limit of R30 000"]);
    expect(limit?.tool).toBe("searchCreditCards");
    expect(limit?.args).toMatchObject({ desiredLimitZar: 30000 });

    const payoff = parseIntent(["I owe R45 000 on my credit card and pay R3 000 a month"]);
    expect(payoff?.tool).toBe("calculateCreditCardOptions");
    expect(payoff?.args).toMatchObject({ balanceZar: 45000, monthlyPaymentZar: 3000 });
  });
});

describe("parseIntent fail-closed cases (null keeps the model turn)", () => {
  it("two unroled amounts never become a loan", () => {
    expect(parseIntent(["personal loan R100 000 or R200 000 over 36 months"])).toBeNull();
  });

  it("a payoff missing either figure stays with the model", () => {
    expect(parseIntent(["I owe R45 000 on my credit card, what should I pay?"])).toBeNull();
  });

  it("multi-tool household asks stay with the model for now", () => {
    expect(
      parseIntent([
        "Total medical aid, car insurance and a personal loan for our household on a budget of R8 000 a month",
      ]),
    ).toBeNull();
  });

  it("counterfactuals stay with the model", () => {
    expect(
      parseIntent(["What if I needed a personal loan of R100 000 over 36 months?"]),
    ).toBeNull();
  });

  it("a later correction outranks an older submitted card (loan)", () => {
    const parsed = parseIntent([
      "Compare personal loans.\nDetails from the intake card:\n- principalZar: R150 000\n- termMonths: 36",
      "Compare personal loans: borrow R200 000 over 60 months",
    ]);
    expect(parsed?.tool).toBe("calculateCreditOptions");
    expect(parsed?.args).toMatchObject({ principalZar: 200000, termMonths: 60 });
  });

  it("a tier restriction survives an intake-card continuation", () => {
    const parsed = parseIntent([
      "Compare hospital-only medical aid for 2 adults and 2 children aged 7 and 9",
      "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2",
    ]);
    expect(parsed?.tool).toBe("searchMedicalPlans");
    expect(parsed?.args).toMatchObject({ children: 2, tiers: ["hospital-only"] });
  });

  it("a bare correction continues the earlier ask with the corrected count", () => {
    const parsed = parseIntent([
      "Compare medical aid for 2 adults and 2 children aged 7 and 9",
      "make that 3 adults",
    ]);
    expect(parsed?.tool).toBe("searchMedicalPlans");
    expect(parsed?.args).toMatchObject({ children: 2, adults: 3, childAges: [7, 9] });
  });

  it("routes a quote-only product without collecting age", () => {
    expect(parseIntent(["Car insurance for my car worth R350 000"])?.tool).toBe(
      "searchInsuranceQuotes",
    );
  });
});
