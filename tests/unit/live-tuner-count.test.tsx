// The tuner entry copy states how many controls the panel exposes
// (flexibility P3), so the count helper must mirror each panel's actual
// Slider/Stepper/Segmented controls — household grows only with the
// insurance and loan parts it prices.
import { describe, it } from "vitest";
import assert from "node:assert/strict";

import { tuningControlCount } from "@/components/live/LiveTuner";

describe("tuningControlCount", () => {
  it("counts each single-category panel's controls", () => {
    assert.equal(tuningControlCount({ kind: "medical", value: { children: 2 } }), 5);
    assert.equal(tuningControlCount({ kind: "medicalYear", value: { children: 2 } }), 5);
    assert.equal(
      tuningControlCount({ kind: "insurance", value: { product: "car", sumInsuredZar: 250_000 } }),
      2,
    );
    assert.equal(
      tuningControlCount({ kind: "credit", value: { principalZar: 50_000, termMonths: 36 } }),
      2,
    );
    assert.equal(
      tuningControlCount({
        kind: "creditCard",
        value: { balanceZar: 10_000, monthlyPaymentZar: 2_000 },
      }),
      2,
    );
    assert.equal(
      tuningControlCount({ kind: "creditCardLimit", value: { desiredLimitZar: 20_000 } }),
      1,
    );
    assert.equal(
      tuningControlCount({ kind: "homeLoan", value: { principalZar: 1_000_000, termMonths: 240 } }),
      2,
    );
    assert.equal(
      tuningControlCount({ kind: "simulate", value: { planId: "plan-a", scenario: "gp_visit" } }),
      1,
    );
  });

  it("grows the household count only with priced insurance and loan parts", () => {
    const base = { children: 1, monthlyBudgetZar: 5_000 };
    assert.equal(tuningControlCount({ kind: "household", value: base }), 6);
    assert.equal(
      tuningControlCount({
        kind: "household",
        value: { ...base, insurance: { product: "car", sumInsuredZar: 250_000, ageYears: 40 } },
      }),
      7,
    );
    assert.equal(
      tuningControlCount({
        kind: "household",
        value: { ...base, loan: { principalZar: 50_000, termMonths: 36 } },
      }),
      8,
    );
    assert.equal(
      tuningControlCount({
        kind: "household",
        value: {
          ...base,
          insurance: { product: "car", sumInsuredZar: 250_000, ageYears: 40 },
          loan: { principalZar: 50_000, termMonths: 36 },
        },
      }),
      9,
    );
  });
});
