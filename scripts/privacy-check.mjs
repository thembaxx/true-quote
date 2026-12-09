// The redaction rules the run journal depends on, asserted on the live code.
// Run with `node scripts/privacy-check.mjs` or through `pnpm check`. No model,
// no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const { dobRedactions, incomeRedactions, redactText } = await import("../src/lib/redact.ts");

const has = (values, expected) =>
  assert.ok(
    values.includes(expected),
    `expected ${JSON.stringify(expected)} in ${JSON.stringify(values)}`,
  );

const CASES = [
  [
    "an income is redacted in its formatted forms",
    () => {
      const tokens = incomeRedactions(
        "monthlyIncomeZar: R35 000 -> maxMonthlyBudgetZar: R10 500 (budget ceiling only)",
      );
      has(tokens, "R35\u00a0000");
      has(tokens, "R35 000");
      has(tokens, "R35000");
      assert.ok(!tokens.includes("R10\u00a0500"), "the budget is not the income");
    },
  ],
  [
    "a profile income line is redacted too",
    () => {
      const tokens = incomeRedactions("Profile: monthly income R42 000 (budget ceiling only).");
      has(tokens, "R42\u00a0000");
      has(tokens, "R42 000");
    },
  ],
  [
    "the text is masked, not removed",
    () => {
      const tokens = incomeRedactions("monthlyIncomeZar: R35 000");
      assert.equal(
        redactText("You said R35\u00a0000 comes in each month.", tokens),
        "You said [redacted] comes in each month.",
      );
    },
  ],
  [
    "an unrelated premium is left alone",
    () => {
      const tokens = incomeRedactions("monthlyIncomeZar: R35 000");
      const line = "The cheapest premium is R2\u00a0730 a month.";
      assert.equal(redactText(line, tokens), line);
    },
  ],
  [
    "no income means nothing to redact",
    () => {
      assert.deepEqual(incomeRedactions("Compare medical aid for my family."), []);
      assert.equal(redactText("Nothing hidden here.", []), "Nothing hidden here.");
    },
  ],
  [
    "a short secret is ignored",
    () => {
      assert.equal(redactText("a b c", ["a"]), "a b c");
    },
  ],
  [
    "a date of birth is redacted in its labelled forms",
    () => {
      has(
        dobRedactions("Profile: date of birth 1990-05-12, monthly income R35 000."),
        "1990-05-12",
      );
      has(dobRedactions("- ageYears: 36 (date of birth 1990-05-12)"), "1990-05-12");
      has(dobRedactions("dateOfBirth: 1985-03-04"), "1985-03-04");
      const tokens = dobRedactions("date of birth 1990-05-12");
      assert.equal(
        redactText("Born 1990-05-12, the member is 36.", tokens),
        "Born [redacted], the member is 36.",
      );
    },
  ],
  [
    "an unlabelled date is left alone",
    () => {
      assert.deepEqual(dobRedactions("Rate card effective 2027-01-01."), []);
      assert.deepEqual(dobRedactions("Compare medical aid for my family."), []);
    },
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("privacy check");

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

  console.log(`\n${CASES.length - failed}/${CASES.length} privacy rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
