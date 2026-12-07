// Invariants the money engine must hold, asserted on the live code.
// Run with `npm run check:engines`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

// The app modules are imported dynamically: static imports are linked before the
// alias hooks run, and the engine uses "@/..." specifiers.
const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");
const {
  ageLoading,
  annualShortfall,
  childAgeLoading,
  householdPremiumCents,
  monthlyPremium,
  searchMedical,
  searchMedicalYear,
} = await import("../src/lib/engine/medical.ts");
const { medicalSearchSchema } = await import("../src/lib/inputs.ts");
const { searchInsurance } = await import("../src/lib/engine/insurance.ts");
const { CREDIT_OFFERS, NCA_INITIATION_CAP_ZAR, NCA_SERVICE_FEE_CAP_ZAR } =
  await import("../src/lib/data/credit-offers.ts");
const { creditOption, searchCredit } = await import("../src/lib/engine/credit.ts");
const { householdTotal } = await import("../src/lib/engine/household.ts");

const near = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) <= 0.005, `${label}: expected ${expected}, got ${actual}`);

const CASES = [
  [
    "medical options are sorted cheapest first",
    () => {
      const options = searchMedical({ mainMemberAge: 40, children: 1 }).options;
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].monthlyPremiumZar >= options[i - 1].monthlyPremiumZar);
      }
    },
  ],
  [
    "age loading changes the premium in the right direction",
    () => {
      const plan = MEDICAL_PLANS[0];
      const young = monthlyPremium(plan, 30, 0);
      const adult = monthlyPremium(plan, 45, 0);
      const senior = monthlyPremium(plan, 60, 0);
      assert.ok(young < adult && adult < senior);
      near(young, Math.round(plan.adultMonthlyZar * 0.85 * 100) / 100, "under 35");
      near(senior, Math.round(plan.adultMonthlyZar * 1.3 * 100) / 100, "55 and over");
      assert.equal(ageLoading(45), 1);
    },
  ],
  [
    "child age loading follows the documented bands",
    () => {
      const plan = MEDICAL_PLANS[0];
      const adultBase = Math.round(plan.adultMonthlyZar * 100);
      const childBase = Math.round(plan.childMonthlyZar * 100);
      const bands = [
        [0, 0.8],
        [5, 0.8],
        [6, 1],
        [12, 1],
        [13, 1.2],
        [17, 1.2],
        [18, 1.5],
        [24, 1.5],
      ];
      for (const [age, loading] of bands) {
        near(
          householdPremiumCents(plan, { mainMemberAge: 45, children: 1, childAges: [age] }),
          adultBase + Math.round(childBase * loading),
          `child age ${age}`,
        );
        assert.equal(childAgeLoading(age), loading, `childAgeLoading(${age})`);
      }
      // No age given pays the base child rate.
      near(
        householdPremiumCents(plan, { mainMemberAge: 45, children: 1 }),
        adultBase + childBase,
        "child with no age",
      );
    },
  ],
  [
    "extra adults are priced at the adult rate with their own age loading",
    () => {
      const plan = MEDICAL_PLANS[0];
      const adultBase = Math.round(plan.adultMonthlyZar * 100);
      for (const extraAge of [18, 34, 35, 54, 55, 100]) {
        near(
          householdPremiumCents(plan, {
            mainMemberAge: 45,
            children: 0,
            adults: 2,
            additionalAdultAges: [extraAge],
          }),
          adultBase + Math.round(adultBase * ageLoading(extraAge)),
          `extra adult ${extraAge}`,
        );
      }
    },
  ],
  [
    "more adults never lowers the premium",
    () => {
      for (const plan of MEDICAL_PLANS) {
        const one = householdPremiumCents(plan, {
          mainMemberAge: 40,
          children: 2,
          adults: 1,
          childAges: [3, 10],
        });
        const two = householdPremiumCents(plan, {
          mainMemberAge: 40,
          children: 2,
          adults: 2,
          additionalAdultAges: [40],
          childAges: [3, 10],
        });
        const three = householdPremiumCents(plan, {
          mainMemberAge: 40,
          children: 2,
          adults: 3,
          additionalAdultAges: [40, 60],
          childAges: [3, 10],
        });
        assert.ok(one < two && two < three, `${plan.id}: ${one} ${two} ${three}`);
      }
    },
  ],
  [
    "older child ages never lower the premium",
    () => {
      for (const plan of MEDICAL_PLANS) {
        let previous = -1;
        for (const age of [0, 5, 6, 12, 13, 17, 18, 24]) {
          const premium = householdPremiumCents(plan, {
            mainMemberAge: 40,
            children: 1,
            childAges: [age],
          });
          assert.ok(
            premium >= previous,
            `${plan.id}: child age ${age} costs less than a younger child`,
          );
          previous = premium;
        }
      }
    },
  ],
  [
    "the medical schema rejects a count and ages that disagree",
    () => {
      assert.equal(
        medicalSearchSchema.safeParse({ mainMemberAge: 40, children: 2, childAges: [5] }).success,
        false,
      );
      assert.equal(
        medicalSearchSchema.safeParse({
          mainMemberAge: 40,
          children: 1,
          adults: 3,
          additionalAdultAges: [30],
        }).success,
        false,
      );
      assert.equal(
        medicalSearchSchema.safeParse({
          mainMemberAge: 40,
          children: 2,
          adults: 3,
          additionalAdultAges: [30, 40],
          childAges: [5, 9],
        }).success,
        true,
      );
    },
  ],
  [
    "the decision re-derivation matches the displayed figure",
    () => {
      const input = {
        mainMemberAge: 41,
        children: 2,
        adults: 2,
        additionalAdultAges: [39],
        childAges: [7, 16],
      };
      // The decision endpoint parses the live inputs with medicalSearchSchema and
      // re-runs searchMedical, so a schema that dropped a field would price a
      // different household than the card showed.
      const displayed = searchMedical(input).options;
      const rederived = searchMedical(medicalSearchSchema.parse(input)).options;
      assert.equal(rederived.length, displayed.length);
      for (const [index, option] of displayed.entries()) {
        assert.equal(rederived[index].planId, option.planId);
        assert.equal(rederived[index].monthlyPremiumZar, option.monthlyPremiumZar);
      }
    },
  ],
  [
    "a plan year is twelve premiums plus the care gap",
    () => {
      const { options } = searchMedicalYear({ mainMemberAge: 40, children: 1 });
      assert.ok(options.length > 0);
      for (const option of options) {
        near(option.annualPremiumZar, option.monthlyPremiumZar * 12, "annual premium");
        near(
          option.annualTotalZar,
          option.annualPremiumZar + option.annualShortfallZar,
          "annual total",
        );
        assert.ok(option.annualShortfallZar >= 0);
      }
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].annualTotalZar >= options[i - 1].annualTotalZar);
      }
    },
  ],
  [
    "chronic spend raises the annual shortfall where cover is partial",
    () => {
      // MedMove covers chronic medication at 70%, so the wasted spend is visible.
      const plan = MEDICAL_PLANS.find((row) => row.id === "medihelp-medmove");
      assert.ok(plan);
      const base = annualShortfall(plan);
      const higher = annualShortfall(plan, {
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: 9000,
      });
      assert.ok(higher > base);
      near(higher - base, (9000 - 1250) * 0.3 * 12, "chronic gap");
    },
  ],
  [
    "household total is the sum of its parts",
    () => {
      const result = householdTotal({
        mainMemberAge: 40,
        children: 2,
        adults: 3,
        additionalAdultAges: [32, 58],
        childAges: [4, 15],
        monthlyBudgetZar: 6000,
        insurance: { product: "car", sumInsuredZar: 180000, ageYears: 40 },
        loan: { principalZar: 50000, termMonths: 24 },
      });
      assert.deepEqual(
        result.parts.map((part) => part.category),
        ["medical", "insurance", "credit"],
      );
      near(
        result.monthlyTotalZar,
        result.parts.reduce((sum, part) => sum + part.monthlyZar, 0),
        "monthly total",
      );
      near(
        result.annualTotalZar,
        result.parts.reduce((sum, part) => sum + part.annualZar, 0),
        "annual total",
      );
      near(result.budgetGapZar, 6000 - result.monthlyTotalZar, "budget gap");
      assert.equal(result.withinBudget, result.budgetGapZar >= 0);
      assert.ok(result.annualTotalZar > result.monthlyTotalZar * 12);
    },
  ],
  [
    "household picks the cheapest medical plan by annual cost",
    () => {
      const members = {
        mainMemberAge: 40,
        children: 2,
        adults: 2,
        additionalAdultAges: [38],
        childAges: [5, 14],
      };
      const cheapest = searchMedicalYear(members).options[0];
      const result = householdTotal({ ...members, monthlyBudgetZar: 6000 });
      assert.equal(result.parts.length, 1);
      assert.equal(result.parts[0].productId, cheapest.planId);
      assert.equal(result.parts[0].annualZar, cheapest.annualTotalZar);
    },
  ],
  [
    "credit fees stay inside the NCA caps",
    () => {
      const { options } = searchCredit({ principalZar: 50000, termMonths: 24 });
      assert.ok(options.length > 0);
      for (const option of options) {
        assert.ok(option.initiationFeeZar <= NCA_INITIATION_CAP_ZAR);
        assert.ok(option.monthlyServiceFeeZar <= NCA_SERVICE_FEE_CAP_ZAR);
        near(
          option.monthlyTotalZar,
          option.monthlyInstalmentZar + option.monthlyServiceFeeZar + option.monthlyCreditLifeZar,
          "credit monthly total",
        );
      }
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].totalCostZar >= options[i - 1].totalCostZar);
      }
    },
  ],
  [
    "credit caps a lender who quotes above the cap",
    () => {
      const greedy = {
        ...CREDIT_OFFERS[0],
        initiationFeeZar: 5000,
        serviceFeeZar: 500,
      };
      const option = creditOption(greedy, 50000, 24);
      assert.equal(option.initiationFeeZar, NCA_INITIATION_CAP_ZAR);
      assert.equal(option.monthlyServiceFeeZar, NCA_SERVICE_FEE_CAP_ZAR);
    },
  ],
  [
    "insurance quotes are sorted cheapest first",
    () => {
      const { quotes } = searchInsurance({ product: "car", sumInsuredZar: 180000, ageYears: 40 });
      for (let i = 1; i < quotes.length; i += 1) {
        assert.ok(quotes[i].monthlyPremiumZar >= quotes[i - 1].monthlyPremiumZar);
      }
    },
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("engine check");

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

  console.log(`\n${CASES.length - failed}/${CASES.length} invariants held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
