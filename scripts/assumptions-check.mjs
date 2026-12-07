// The chips a priced turn shows for the details it ran on. Pins the two rules
// that matter: only values an engine really used, and nothing that would leak
// the income the transcript redacts.
// Run with `pnpm check:assumptions`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import fc from "fast-check";

const { assumptionChips } = await import("../src/lib/assumptions.ts");
const { formatZar } = await import("../src/lib/engine/money.ts");

const RUNS = 250;

const ALLOWED = new Set(["adults", "children", "sumInsuredZar", "principalZar", "termMonths"]);
const POSITIONS = ["adults", "children", "sumInsuredZar", "principalZar", "termMonths"];

const labels = (inputs) => assumptionChips(inputs).map((chip) => chip.label);
const keys = (inputs) => assumptionChips(inputs).map((chip) => chip.key);

const CASES = [
  [
    "household counts read as people, not raw numbers",
    () => {
      assert.deepEqual(labels([{ adults: 2, children: 1 }]), ["2 adults", "1 child"]);
      assert.deepEqual(labels([{ adults: 1, children: 4 }]), ["1 adult", "4 children"]);
    },
  ],
  [
    "zero children is stated, not hidden",
    () => {
      assert.deepEqual(labels([{ adults: 1, children: 0 }]), ["1 adult", "no children"]);
    },
  ],
  [
    "the same input from two tools is one chip",
    () => {
      assert.deepEqual(keys([{ adults: 2 }, { adults: 2, children: 1 }]), ["adults", "children"]);
    },
  ],
  [
    "cover, loan and term are formatted, never summed",
    () => {
      const chips = assumptionChips([
        { sumInsuredZar: 150_000, principalZar: 50_000, termMonths: 36 },
      ]);
      assert.deepEqual(
        chips.map((chip) => chip.label),
        [`${formatZar(150_000)} cover`, `${formatZar(50_000)} loan`, "36 months"],
      );
    },
  ],
  [
    "income, budget, age and other notes never become chips",
    () => {
      assert.deepEqual(
        assumptionChips([
          {
            monthlyIncomeZar: 25_000,
            maxMonthlyBudgetZar: 7_500,
            monthlyBudgetZar: 7_500,
            ageYears: 34,
            chronicMonthlyZar: 1_800,
            province: "Gauteng",
            selfEmployed: true,
          },
        ]),
        [],
      );
    },
  ],
  [
    "chips keep one order whatever order the tools ran in",
    () => {
      const ordered = ["adults", "children", "sumInsuredZar", "principalZar", "termMonths"];
      const input = {
        termMonths: 24,
        principalZar: 40_000,
        sumInsuredZar: 90_000,
        children: 2,
        adults: 2,
      };
      assert.deepEqual(keys([input]), ordered);
    },
  ],
  [
    "impossible values are ignored, not shown as zero",
    () => {
      assert.deepEqual(
        assumptionChips([
          { adults: 0, children: -1, termMonths: 0, sumInsuredZar: Number.NaN, principalZar: -5 },
        ]),
        [],
      );
    },
  ],
  [
    "every chip is allowed, unique and in order",
    () =>
      fc.assert(
        fc.property(
          fc.array(
            fc.record(
              {
                adults: fc.oneof(fc.integer({ min: 0, max: 6 }), fc.constant(undefined)),
                children: fc.oneof(fc.integer({ min: -1, max: 10 }), fc.constant(undefined)),
                sumInsuredZar: fc.oneof(
                  fc.integer({ min: -1_000, max: 5_000_000 }),
                  fc.constant(undefined),
                ),
                principalZar: fc.oneof(
                  fc.integer({ min: -1_000, max: 500_000 }),
                  fc.constant(undefined),
                ),
                termMonths: fc.oneof(fc.integer({ min: 0, max: 72 }), fc.constant(undefined)),
                monthlyBudgetZar: fc.integer({ min: 0, max: 100_000 }),
              },
              { requiredKeys: [] },
            ),
            { maxLength: 5 },
          ),
          (inputs) => {
            const chips = assumptionChips(inputs);
            const seen = new Set();
            for (const chip of chips) {
              assert.ok(ALLOWED.has(chip.key), `unexpected chip ${chip.key}`);
              assert.ok(!seen.has(chip.key), `duplicate chip ${chip.key}`);
              seen.add(chip.key);
              assert.ok(chip.label.length > 0, "a chip has no label");
              assert.ok(!/budget|income/i.test(chip.label), "a chip leaked a budget or income");
            }
            const order = [...chips].map((chip) => chip.key);
            assert.deepEqual(
              order,
              [...order].sort((a, b) => POSITIONS.indexOf(a) - POSITIONS.indexOf(b)),
            );
          },
        ),
        { numRuns: RUNS },
      ),
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("assumptions check");

  for (const [index, [name, check]] of CASES.entries()) {
    try {
      await check();
      console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      for (const line of String(error.message).split("\n").slice(0, 8))
        console.log(`        ${line}`);
    }
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} assumption rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
