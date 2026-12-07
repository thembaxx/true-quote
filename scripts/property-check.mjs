// Randomised properties over the money engines. engine-check.mjs pins named
// invariants on hand-picked inputs; this walks the input space instead, so a
// household mix, a loan term or a dependant count nobody thought to hard-code
// still has to keep every total equal to its parts. A failure prints the shrunk
// counterexample and the seed.
// Run with `pnpm check:properties`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import fc from "fast-check";

const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");
const { INSURANCE_PLANS } = await import("../src/lib/data/insurance-plans.ts");
const { CREDIT_OFFERS, NCA_INITIATION_CAP_ZAR, NCA_SERVICE_FEE_CAP_ZAR } =
  await import("../src/lib/data/credit-offers.ts");
const { householdPremiumCents, lateJoinerPenaltyPct, medicalYear, searchMedicalYear } =
  await import("../src/lib/engine/medical.ts");
const { insuranceMonthlyCents } = await import("../src/lib/engine/insurance.ts");
const { creditOption } = await import("../src/lib/engine/credit.ts");
const { householdTotal } = await import("../src/lib/engine/household.ts");

/** Every property runs this many generated cases before it is allowed to pass. */
const RUNS = 250;

const centsOf = (zar) => Math.round(zar * 100);

/** Money leaves the engines as ZAR, so every figure must land on a whole cent. */
function assertWholeCents(value, path) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertWholeCents(item, `${path}[${index}]`));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) assertWholeCents(item, `${path}.${key}`);
    return;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return;
  const cents = value * 100;
  assert.ok(
    Math.abs(cents - Math.round(cents)) < 1e-6,
    `${path}: ${value} is not a whole number of cents`,
  );
}

const plan = fc.constantFrom(...MEDICAL_PLANS);
const insurancePlan = fc.constantFrom(...INSURANCE_PLANS);
const creditOffer = fc.constantFrom(...CREDIT_OFFERS);
const children = fc.integer({ min: 0, max: 10 });

const household = fc.record({
  children,
  adults: fc.option(fc.integer({ min: 1, max: 6 }), { nil: undefined }),
  monthlyBudgetZar: fc.integer({ min: 0, max: 200_000 }),
  gpVisitsPerYear: fc.integer({ min: 0, max: 24 }),
  specialistVisitsPerYear: fc.integer({ min: 0, max: 12 }),
  chronicMonthlyZar: fc.integer({ min: 0, max: 50_000 }),
  insurance: fc.option(
    fc.record({
      product: fc.constantFrom("car", "building", "contents", "life"),
      sumInsuredZar: fc.integer({ min: 1_000, max: 5_000_000 }),
      ageYears: fc.integer({ min: 18, max: 75 }),
    }),
    { nil: undefined },
  ),
  loan: fc.option(
    fc.record({
      principalZar: fc.integer({ min: 1_000, max: 500_000 }),
      termMonths: fc.integer({ min: 6, max: 72 }),
    }),
    { nil: undefined },
  ),
});

const CASES = [
  [
    "a plan year is twelve premiums plus the care gap, to the cent",
    () =>
      fc.assert(
        fc.property(plan, children, (chosen, kids) => {
          const year = medicalYear(chosen, kids);
          assertWholeCents(year, "medicalYear");
          assert.equal(centsOf(year.annualPremiumZar), centsOf(year.monthlyPremiumZar) * 12);
          assert.equal(
            centsOf(year.annualTotalZar),
            centsOf(year.annualPremiumZar) + centsOf(year.annualShortfallZar),
          );
          assert.ok(year.annualShortfallZar >= 0, "a care gap is never negative");
          assert.ok(
            year.annualTotalZar >= year.annualPremiumZar,
            "a year costs at least its premiums",
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "a premium is exactly the published principal, adult and child rates",
    () =>
      fc.assert(
        fc.property(plan, children, fc.integer({ min: 1, max: 6 }), (chosen, kids, adults) => {
          assert.equal(
            householdPremiumCents(chosen, { children: kids, adults }),
            centsOf(chosen.principalMonthlyZar) +
              (adults - 1) * centsOf(chosen.adultDependantMonthlyZar) +
              Math.min(kids, chosen.maxChargedChildren ?? kids) * centsOf(chosen.childMonthlyZar),
            `${chosen.plan}: ${adults} adults, ${kids} children`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "more adults never lowers the premium",
    () =>
      fc.assert(
        fc.property(plan, children, fc.integer({ min: 1, max: 5 }), (chosen, kids, adults) => {
          assert.ok(
            householdPremiumCents(chosen, { children: kids, adults: adults + 1 }) >=
              householdPremiumCents(chosen, { children: kids, adults }),
            `${chosen.plan}: ${adults + 1} adults cost less than ${adults}`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "more children never lowers the premium",
    () =>
      fc.assert(
        fc.property(plan, children, (chosen, kids) => {
          assert.ok(
            householdPremiumCents(chosen, { children: kids + 1 }) >=
              householdPremiumCents(chosen, { children: kids }),
            `${chosen.plan}: ${kids + 1} children cost less than ${kids}`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "a child age only moves a dependant between published categories",
    () =>
      fc.assert(
        fc.property(plan, fc.integer({ min: 0, max: 30 }), (chosen, childAge) => {
          const flat = householdPremiumCents(chosen, { children: 1 });
          const classified = householdPremiumCents(chosen, {
            children: 1,
            childAges: [childAge],
          });
          if (chosen.childRateBelowAge === undefined || childAge < chosen.childRateBelowAge) {
            assert.equal(classified, flat, `${chosen.plan}: age ${childAge} changed the figure`);
          } else {
            assert.equal(
              classified,
              flat - centsOf(chosen.childMonthlyZar) + centsOf(chosen.adultDependantMonthlyZar),
              `${chosen.plan}: age ${childAge} did not move to the adult rate`,
            );
          }
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "a yearly plan prices the same household as the monthly premium",
    () =>
      fc.assert(
        fc.property(plan, children, fc.integer({ min: 1, max: 6 }), (chosen, kids, adults) => {
          const household = { children: kids, adults };
          assert.equal(
            centsOf(medicalYear(chosen, kids, adults).monthlyPremiumZar),
            householdPremiumCents(chosen, household),
            `${chosen.plan}: medicalYear drifted from the household`,
          );
          const option = searchMedicalYear(household).options.find(
            (row) => row.planId === chosen.id,
          );
          assert.ok(option, `${chosen.plan} missing from the yearly search`);
          assert.equal(
            centsOf(option.monthlyPremiumZar),
            householdPremiumCents(chosen, household),
            `${chosen.plan}: searchMedicalYear priced a different household`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "the late-joiner penalty never falls as uncovered years grow",
    () =>
      fc.assert(
        fc.property(
          fc.integer({ min: 18, max: 100 }),
          fc.integer({ min: 0, max: 60 }),
          (memberAge, coverYears) => {
            const pct = lateJoinerPenaltyPct(memberAge, coverYears);
            assert.ok([0, 5, 25, 50, 75].includes(pct), `unexpected band ${pct}`);
            assert.ok(
              lateJoinerPenaltyPct(memberAge + 1, coverYears) >= pct,
              "an older member drops a band",
            );
            assert.ok(
              lateJoinerPenaltyPct(memberAge, coverYears + 1) <= pct,
              "more cover raises the penalty",
            );
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "a loan's cost of credit reconciles with its instalment, fee and principal",
    () =>
      fc.assert(
        fc.property(
          creditOffer,
          fc.integer({ min: 1_000, max: 500_000 }),
          fc.integer({ min: 6, max: 72 }),
          (offer, principal, termMonths) => {
            const term = Math.min(termMonths, offer.maxTermMonths);
            const loan = creditOption(offer, principal, term);
            assertWholeCents(loan, "creditOption");
            assert.equal(
              centsOf(loan.monthlyTotalZar),
              centsOf(loan.monthlyInstalmentZar) +
                centsOf(loan.monthlyServiceFeeZar) +
                centsOf(loan.monthlyCreditLifeZar),
            );
            assert.equal(
              centsOf(loan.totalCostZar),
              centsOf(loan.monthlyTotalZar) * term +
                centsOf(loan.initiationFeeZar) -
                centsOf(principal),
            );
            assert.ok(
              loan.initiationFeeZar <= NCA_INITIATION_CAP_ZAR,
              "initiation fee over the cap",
            );
            assert.ok(
              loan.monthlyServiceFeeZar <= NCA_SERVICE_FEE_CAP_ZAR,
              "service fee over the cap",
            );
            assert.ok(loan.monthlyInstalmentZar > 0, "an instalment is never zero");
            assert.ok(loan.totalCostZar >= 0, "cost of credit is never negative");
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "a household total is exactly the sum of its lines",
    () =>
      fc.assert(
        fc.property(household, (input) => {
          const total = householdTotal(input);
          assertWholeCents(total, "householdTotal");
          assert.equal(
            centsOf(total.monthlyTotalZar),
            total.parts.reduce((sum, part) => sum + centsOf(part.monthlyZar), 0),
          );
          assert.equal(
            centsOf(total.annualTotalZar),
            total.parts.reduce((sum, part) => sum + centsOf(part.annualZar), 0),
          );
          assert.equal(
            centsOf(total.budgetGapZar),
            centsOf(input.monthlyBudgetZar) - centsOf(total.monthlyTotalZar),
          );
          assert.equal(total.withinBudget, centsOf(total.budgetGapZar) >= 0);
          assert.ok(
            centsOf(total.annualTotalZar) >= centsOf(total.monthlyTotalZar),
            "a year costs at least a month",
          );
          for (const part of total.parts) {
            assert.ok(part.monthlyZar > 0, `${part.productId} costs nothing`);
            assert.ok(part.finePrintCatch.length > 0, `${part.productId} has no catch`);
          }
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "a surplus or shortfall flag agrees with the figure beside it",
    () =>
      fc.assert(
        fc.property(
          children,
          fc.integer({ min: 0, max: 50_000 }),
          (kids, budget) => {
            const { options } = searchMedicalYear({
              children: kids,
              maxMonthlyBudgetZar: budget,
            });
            for (const option of options) {
              assert.equal(option.withinBudget, option.monthlyPremiumZar <= budget, option.planId);
            }
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "an insurance premium respects its minimum and the over-60 surcharge",
    () =>
      fc.assert(
        fc.property(
          insurancePlan,
          fc.integer({ min: 1_000, max: 5_000_000 }),
          fc.integer({ min: 18, max: 59 }),
          (chosen, sumInsuredZar, ageYears) => {
            const premium = insuranceMonthlyCents(chosen, sumInsuredZar, ageYears);
            const senior = insuranceMonthlyCents(chosen, sumInsuredZar, 61);
            assert.ok(Number.isInteger(premium), "a premium is whole cents");
            assert.ok(
              premium >= centsOf(chosen.minMonthlyZar),
              `${chosen.id} under the minimum premium`,
            );
            assert.ok(senior >= premium, `${chosen.id} drops when the member turns 61`);
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "the over-60 surcharge starts after the birthday, not on it",
    () =>
      fc.assert(
        fc.property(
          insurancePlan,
          fc.integer({ min: 1_000, max: 5_000_000 }),
          (insurer, sumInsuredZar) => {
            assert.ok(
              insuranceMonthlyCents(insurer, sumInsuredZar, 60) <=
                insuranceMonthlyCents(insurer, sumInsuredZar, 61),
              `${insurer.id}: age 61 should not cost less than age 60`,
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

  console.log("property check");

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

  console.log(`\n${CASES.length - failed}/${CASES.length} properties held over ${RUNS} cases each`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
