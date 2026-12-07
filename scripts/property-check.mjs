// Randomised properties over the money engines. engine-check.mjs pins named
// invariants on hand-picked inputs; this walks the input space instead, so an age
// in the 22-55 band, a loan term or a household mix nobody thought to hard-code
// still has to keep every total equal to its parts. A failure prints the shrunk
// counterexample and the seed.
// Run with `npm run check:properties`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import fc from "fast-check";

const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");
const { INSURANCE_PLANS } = await import("../src/lib/data/insurance-plans.ts");
const { CREDIT_OFFERS, NCA_INITIATION_CAP_ZAR, NCA_SERVICE_FEE_CAP_ZAR } =
  await import("../src/lib/data/credit-offers.ts");
const { householdPremiumCents, monthlyPremiumCents, medicalYear, searchMedicalYear } =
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
const age = fc.integer({ min: 18, max: 100 });
const children = fc.integer({ min: 0, max: 10 });
const additionalAdultAges = fc.array(fc.integer({ min: 18, max: 100 }), { maxLength: 5 });
const childAges = fc.array(fc.integer({ min: 0, max: 24 }), { maxLength: 10 });

const household = fc.record({
  mainMemberAge: age,
  children,
  adults: fc.option(fc.integer({ min: 1, max: 6 }), { nil: undefined }),
  additionalAdultAges,
  childAges,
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
        fc.property(plan, age, children, (chosen, memberAge, kids) => {
          const year = medicalYear(chosen, memberAge, kids);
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
    "premiums never fall as the member ages",
    () =>
      fc.assert(
        fc.property(plan, children, fc.integer({ min: 18, max: 99 }), (chosen, kids, memberAge) => {
          assert.ok(
            monthlyPremiumCents(chosen, memberAge, kids) <=
              monthlyPremiumCents(chosen, memberAge + 1, kids),
            `${chosen.plan}: age ${memberAge} should not cost more than age ${memberAge + 1}`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "more adults never lowers the premium",
    () =>
      fc.assert(
        fc.property(
          plan,
          age,
          children,
          childAges,
          additionalAdultAges,
          fc.integer({ min: 18, max: 100 }),
          (chosen, memberAge, kids, kidAges, extraAges, nextAge) => {
            const oneFewer = householdPremiumCents(chosen, {
              mainMemberAge: memberAge,
              children: kids,
              adults: extraAges.length + 1,
              additionalAdultAges: extraAges,
              childAges: kidAges,
            });
            const oneMore = householdPremiumCents(chosen, {
              mainMemberAge: memberAge,
              children: kids,
              adults: extraAges.length + 2,
              additionalAdultAges: [...extraAges, nextAge],
              childAges: kidAges,
            });
            assert.ok(
              oneMore >= oneFewer,
              `${chosen.plan}: ${extraAges.length + 2} adults cost less than ${extraAges.length + 1}`,
            );
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "an older child never lowers the premium",
    () =>
      fc.assert(
        fc.property(plan, age, fc.integer({ min: 0, max: 23 }), (chosen, memberAge, childAge) => {
          const younger = householdPremiumCents(chosen, {
            mainMemberAge: memberAge,
            children: 1,
            childAges: [childAge],
          });
          const older = householdPremiumCents(chosen, {
            mainMemberAge: memberAge,
            children: 1,
            childAges: [childAge + 1],
          });
          assert.ok(
            older >= younger,
            `${chosen.plan}: child age ${childAge} costs more than child age ${childAge + 1}`,
          );
        }),
        { numRuns: RUNS },
      ),
  ],
  [
    "a yearly plan prices the same household as the monthly premium",
    () =>
      fc.assert(
        fc.property(
          plan,
          age,
          children,
          additionalAdultAges,
          (chosen, memberAge, kids, extraAges) => {
            const household = {
              mainMemberAge: memberAge,
              children: kids,
              adults: extraAges.length + 1,
              additionalAdultAges: extraAges,
            };
            assert.equal(
              centsOf(medicalYear(chosen, memberAge, kids).monthlyPremiumZar),
              householdPremiumCents(chosen, { mainMemberAge: memberAge, children: kids }),
              `${chosen.plan}: the old signature drifted from the full household`,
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
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "every age in the 22-55 band is priced on its own loading",
    () =>
      fc.assert(
        fc.property(plan, fc.integer({ min: 22, max: 55 }), (chosen, memberAge) => {
          const loading = memberAge < 35 ? 0.85 : memberAge < 55 ? 1 : 1.3;
          const expected = Math.round(centsOf(chosen.adultMonthlyZar) * loading);
          assert.equal(
            monthlyPremiumCents(chosen, memberAge, 0),
            expected,
            `${chosen.plan} at ${memberAge}`,
          );
        }),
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
          age,
          children,
          fc.integer({ min: 0, max: 50_000 }),
          (memberAge, kids, budget) => {
            const { options } = searchMedicalYear({
              mainMemberAge: memberAge,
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
