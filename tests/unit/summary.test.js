// Invariants for the annual summary bar, asserted on the live derivation.
// Run with `pnpm check:summary`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { compareTurnSummaries, readTurnSummary } from "@/lib/turn-summary";

const message = (...parts) => ({ id: "m", role: "assistant", parts });
const tool = (name, output) => ({
  type: `tool-${name}`,
  toolCallId: name,
  state: "output-available",
  input: {},
  output,
});

const CASES = [
  [
    "monthly premiums are annualised by twelve",
    () => {
      const summary = readTurnSummary(
        message(
          tool("searchMedicalPlans", {
            options: [{ monthlyPremiumZar: 2730 }, { monthlyPremiumZar: 3730 }],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 32760);
      assert.equal(summary?.note?.zar, 12000);
      assert.equal(summary?.note?.label, "a year below the dearest premium");
    },
  ],
  [
    "a plan-year summary copies the annual total, not a monthly figure",
    () => {
      const summary = readTurnSummary(
        message(
          tool("planMedicalYear", {
            options: [{ annualTotalZar: 32760 }, { annualTotalZar: 42760 }],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 32760);
      assert.equal(summary?.note?.zar, 10000);
      assert.match(summary?.basis ?? "", /out-of-pocket/);
    },
  ],
  [
    "credit keeps its term and measures cost of credit over it",
    () => {
      const summary = readTurnSummary(
        message(
          tool("calculateCreditOptions", {
            inputs: { termMonths: 36 },
            options: [{ totalCostZar: 5000 }, { totalCostZar: 6500 }],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 5000);
      assert.equal(summary?.cadence, "over 36 months");
      assert.equal(summary?.note?.zar, 1500);
    },
  ],
  [
    "a wanted card limit summaries the lowest account fee, not a payoff",
    () => {
      const row = (lender, monthlyFeeZar) => ({
        offerId: `${lender.toLowerCase()}-credit-card`,
        lender,
        product: "Credit Card",
        monthlyFeeZar,
        finePrintCatch: "A catch.",
      });
      const summary = readTurnSummary(
        message(
          tool("searchCreditCards", {
            options: [row("Nedbank", 45), row("Capitec", 60), row("FNB", 75)],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 45);
      assert.equal(summary?.cadence, "a month");
      assert.equal(summary?.note?.zar, 30);
      assert.equal(summary?.cheapest?.provider, "Nedbank");
      assert.equal(summary?.cheapest?.monthlyZar, 45);
      assert.match(summary?.basis ?? "", /before interest/);
    },
  ],
  [
    "a household budget gap is annualised and named",
    () => {
      // Monthly gap R500 under budget, but the annual total is not twelve
      // monthly totals: 12 x R17 500 = R210 000 plus R3 300 of care gap and
      // once-off fees. Against twelve budgets (R216 000) the year is R2 700
      // under — not the R6 000 that annualising the monthly gap would claim.
      const summary = readTurnSummary(
        message(
          tool("planHousehold", {
            inputs: { monthlyBudgetZar: 18000 },
            annualTotalZar: 213300,
            budgetGapZar: 500,
            parts: [{}, {}, {}],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 213300);
      assert.equal(summary?.note?.zar, 2700);
      assert.equal(summary?.note?.tone, "gain");
      assert.match(summary?.note?.label ?? "", /under your budget/);
    },
  ],
  [
    "insurance premiums are annualised and keep premiums as the basis",
    () => {
      const summary = readTurnSummary(
        message(
          tool("searchInsuranceQuotes", {
            quotes: [{ monthlyPremiumZar: 900 }, { monthlyPremiumZar: 1200 }],
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 10800);
      assert.equal(summary?.note?.zar, 3600);
      assert.match(summary?.basis ?? "", /Premiums only/);
    },
  ],
  [
    "the average annualises the exact mean, not a whole-rand rounding of it",
    () => {
      // Monthly [255, 285, 322.50, 360] mean R305.625; annualised exactly R3 667.50.
      // Rounding the mean to R306 first would claim R3 672.
      const summary = readTurnSummary(
        message(
          tool("searchInsuranceQuotes", {
            quotes: [
              { monthlyPremiumZar: 255 },
              { monthlyPremiumZar: 285 },
              { monthlyPremiumZar: 322.5 },
              { monthlyPremiumZar: 360 },
            ],
          }),
        ),
      );
      assert.equal(summary?.averageZar, 3667.5);
    },
  ],
  [
    "a simulation names both the annual gap and the event share",
    () => {
      const summary = readTurnSummary(
        message(
          tool("simulateOutOfPocket", {
            annualShortfallZar: 10700,
            outOfPocketZar: 750,
            plan: "Bonitas BonStart Plus",
            scenario: "GP visit",
          }),
        ),
      );
      assert.equal(summary?.headlineZar, 10700);
      assert.equal(summary?.note?.zar, 750);
      assert.match(summary?.note?.label ?? "", /GP visit/);
    },
  ],
  [
    "the broader household view wins over a single search",
    () => {
      const summary = readTurnSummary(
        message(
          tool("searchMedicalPlans", { options: [{ monthlyPremiumZar: 1000 }] }),
          tool("planHousehold", {
            inputs: { monthlyBudgetZar: 18000 },
            annualTotalZar: 216000,
            budgetGapZar: 0,
            parts: [{}],
          }),
        ),
      );
      assert.equal(summary?.category, "household");
    },
  ],
  [
    "a turn that priced nothing has no summary",
    () => {
      assert.equal(readTurnSummary(message({ type: "text", text: "Which province?" })), null);
      assert.equal(readTurnSummary(null), null);
    },
  ],
  [
    "like-for-like summaries state what changed, unlike ones stay silent",
    () => {
      const medical = (premiums) =>
        readTurnSummary(
          message(
            tool("searchMedicalPlans", {
              options: premiums.map((monthlyPremiumZar) => ({ monthlyPremiumZar })),
            }),
          ),
        );
      const before = medical([1000, 2000]);
      const lower = compareTurnSummaries(before, medical([900, 2000]));
      assert.equal(lower?.zar, 1200);
      assert.equal(lower?.tone, "gain");
      assert.match(lower?.label ?? "", /lower/);

      const higher = compareTurnSummaries(before, medical([1100, 2000]));
      assert.equal(higher?.zar, 1200);
      assert.equal(higher?.tone, "warn");
      assert.match(higher?.label ?? "", /higher/);

      assert.equal(compareTurnSummaries(before, before), null);
      const insurance = readTurnSummary(
        message(tool("searchInsuranceQuotes", { quotes: [{ monthlyPremiumZar: 1000 }] })),
      );
      assert.equal(compareTurnSummaries(before, insurance), null);
      assert.equal(compareTurnSummaries(null, before), null);
      assert.equal(compareTurnSummaries(before, null), null);
    },
  ],
];

describe("annual summary", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
