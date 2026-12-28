// Every field a tool returns must be rendered by the catalog, or be named
// here with where it is handled instead. A new engine field that no card can
// show fails this check until it is wired into the catalog or allowlisted
// with a reason. Run with `pnpm check:coverage`. No model, no network.

import "./lib/alias-hooks.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const { tools } = await import("../src/lib/tools.ts");
const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");

/**
 * Fields deliberately not copied by the model into a card, with the surface
 * that handles them instead. Anything not here and not named in the catalog
 * is a coverage failure.
 */
const HANDLED_ELSEWHERE = {
  firstYearZar: "loan cash flows in household annualZar or card fees in finePrintCatch",
  lowerMonthlyZar: "lower endpoint of monthly range in loan finePrintCatch",
  // Echoed tool arguments: read as assumption chips and What-if inputs,
  // and excluded from grounding evidence by design.
  inputs: "echoed arguments, shown as assumption chips and live-panel inputs",
  // Product identifiers and lender names: shown via product-id lookup / provider tile, not copied by the model.
  offerId: "rendered by product-id lookup on the card",
  lender: "shown as the provider tile on the offer card",
  // Monthly totals: shown as monthlyZar on the offer card.
  monthlyTotalZar: "shown as monthlyZar on the offer card",
  monthlyPaymentZar: "shown as monthlyZar on the credit-card payoff card",
  // Rate-rise scenario figure: named in prose beside the comparison.
  balanceTrendRateUp: "named in prose beside the rate-rise scenario",
  // Household budget gap: named in prose beside the household total.
  budgetGapZar: "named in prose beside the household total",
  // Co-payment: shown as impactZar catch on the medical card.
  coPaymentZar: "shown as impactZar catch on the medical card",
  mix: "echoed event mix, shown by the What-if sliders",
  // Provenance is rendered by product-id lookup (ProvenanceLine and the
  // detail drawer's rate-card note), never copied by the model.
  effectiveFrom: "rendered by product-id lookup on the card",
  rateCardVersion: "rendered by product-id lookup in the detail drawer",
  sourceUrl: "linked by product-id lookup in the detail drawer",
  // Tool caveats and assumptions are copied into CaveatsCard items.
  assumptions: "copied into CaveatsCard items",
  caveats: "copied into CaveatsCard items",
  // Bounds for the no-offer path: named in prose beside an UnavailableCard.
  maxPrincipalZar: "named in prose when no lender prices the request",
  maxTermMonths: "named in prose when no lender prices the request",
  excludedCount: "internal eligibility count, not a reader figure",
  neverSettlesCount:
    "cards that never settle at this payment, named in prose beside the UnavailableCard",
  // Household categories the engines could not price: named in the answer
  // before the total, and listed by the household What-if panel.
  unpriced: "named before the household total and listed in the What-if panel",
  // The simulation result's fine print rides on the offer card; this card
  // carries the tool caveat instead.
  finePrintCatchSimulate: "the scenario card carries the tool caveat instead",
  // The row arrays themselves: rendered as the repeated offer cards.
  options: "the row array rendered as repeated offer cards",
  quotes: "the row array rendered as repeated offer cards",
  parts: "the row array rendered as repeated household cards",
};

const SAMPLES = [
  // Budgets are passed so the budget verdict field exists to be covered: with
  // no budget stated the engines now omit it rather than inventing one.
  ["searchMedicalPlans", { children: 1, adults: 2, maxMonthlyBudgetZar: 8000 }],
  ["planMedicalYear", { children: 1, adults: 2, maxMonthlyBudgetZar: 8000 }],
  [
    "searchInsuranceQuotes",
    { product: "car", sumInsuredZar: 300000, ageYears: 40, maxMonthlyBudgetZar: 800 },
  ],
  ["calculateCreditOptions", { principalZar: 50000, termMonths: 36, monthlyBudgetZar: 3000 }],
  [
    "calculateCreditCardOptions",
    { balanceZar: 40000, monthlyPaymentZar: 2500, monthlyBudgetZar: 3000 },
  ],
  ["searchCreditCards", { desiredLimitZar: 5000 }],
  ["calculateHomeLoanOptions", { principalZar: 2000000, termMonths: 240, monthlyBudgetZar: 25000 }],
  ["simulateOutOfPocket", { planId: MEDICAL_PLANS[0].id, scenario: "gp_visit" }],
  [
    "planHousehold",
    {
      children: 1,
      adults: 2,
      monthlyBudgetZar: 9000,
      insurance: { product: "car", sumInsuredZar: 300000, ageYears: 40 },
      loan: { principalZar: 50000, termMonths: 36 },
    },
  ],
];

/** Keys of one tool result's rows (options/quotes/parts) plus its top level. */
function fieldsOf(toolName, result) {
  const keys = new Set(Object.keys(result));
  for (const listKey of ["options", "quotes", "parts"]) {
    const rows = result[listKey];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (row && typeof row === "object") {
        for (const key of Object.keys(row)) keys.add(key);
      }
    }
  }
  void toolName;
  return keys;
}

export async function run() {
  const catalog =
    readdirSync(join(ROOT, "src/lib/catalog"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => readFileSync(join(ROOT, "src/lib/catalog", f), "utf8"))
      .join("\n") +
    "\n" +
    readFileSync(join(ROOT, "src/lib/catalog.ts"), "utf8");
  const problems = [];
  let total = 0;

  for (const [toolName, input] of SAMPLES) {
    const result = await tools[toolName].execute(input, {});
    for (const field of fieldsOf(toolName, result)) {
      total += 1;
      if (field === "finePrintCatch" && toolName === "simulateOutOfPocket") {
        continue; // handled as finePrintCatchSimulate above
      }
      if (field in HANDLED_ELSEWHERE) continue;
      if (!catalog.includes(field)) {
        problems.push(
          `${toolName} returns "${field}", which no catalog component names. Wire it into the catalog or allowlist it in field-coverage-check.mjs with where it is handled.`,
        );
      }
    }
  }

  // The allowlist itself must stay honest: every entry names a real handling.
  for (const [field, reason] of Object.entries(HANDLED_ELSEWHERE)) {
    total += 1;
    if (!reason || reason.length < 10) {
      problems.push(`allowlisted field "${field}" has no real reason`);
    }
  }

  console.log("field coverage check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(`\n${total - problems.length}/${total} tool fields are rendered or allowlisted`);
  return { failed: problems.length, total };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
