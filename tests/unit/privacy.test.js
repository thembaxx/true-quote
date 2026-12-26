// The redaction rules the run journal depends on, asserted on the live code.
// Run with `node scripts/privacy-check.mjs` or through `pnpm check`. No model,
// no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { dobRedactions, incomeRedactions, redactText } from "@/lib/redact";

const has = (values, expected) =>
  assert.ok(
    values.includes(expected),
    `expected ${JSON.stringify(expected)} in ${JSON.stringify(values)}`,
  );

const CASES = [
  [
    "four-digit income remains private when respelled",
    () => {
      const tokens = incomeRedactions("monthly income 4500");
      assert.equal(redactText("R 4 500 or 4500", tokens), "[redacted] or [redacted]");
    },
  ],
  [
    "longer overlapping secrets and slash dates are masked completely",
    () => {
      assert.equal(redactText("R45000", ["4500", "R45000"]), "[redacted]");
      has(dobRedactions("DOB: 1990/05/12"), "1990-05-12");
    },
  ],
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

describe("privacy redaction", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
