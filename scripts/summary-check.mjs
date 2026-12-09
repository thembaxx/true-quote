// Invariants for the annual summary bar, asserted on the live derivation.
// Run with `pnpm check:summary`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const { readTurnSummary } = await import("../src/lib/turn-summary.ts");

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
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("summary check");

  for (const [index, [name, check]] of CASES.entries()) {
    try {
      check();
      console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      console.log(`        ${error.message}`);
    }
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} summary rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
