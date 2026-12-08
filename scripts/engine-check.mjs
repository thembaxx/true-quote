// Invariants the money engine must hold, asserted on the live code.
// Run with `pnpm check:engines`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

// The app modules are imported dynamically: static imports are linked before the
// alias hooks run, and the engine uses "@/..." specifiers.
const { MEDICAL_PLANS, rateCardIsCurrent } = await import("../src/lib/data/medical-schemes.ts");
const {
  annualShortfall,
  householdPremiumCents,
  lateJoinerPenaltyCents,
  lateJoinerPenaltyPct,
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
      const options = searchMedical({ children: 1 }).options;
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].monthlyPremiumZar >= options[i - 1].monthlyPremiumZar);
      }
    },
  ],
  [
    "the premium is exactly the published principal, adult and child rates",
    () => {
      const plan = MEDICAL_PLANS[0];
      const cents = (zar) => Math.round(zar * 100);
      near(
        householdPremiumCents(plan, { children: 0, adults: 1 }),
        cents(plan.principalMonthlyZar),
        "principal alone",
      );
      near(
        householdPremiumCents(plan, { children: 0, adults: 2 }),
        cents(plan.principalMonthlyZar) + cents(plan.adultDependantMonthlyZar),
        "principal plus one adult dependant",
      );
      near(
        householdPremiumCents(plan, { children: 2, adults: 1 }),
        cents(plan.principalMonthlyZar) + 2 * cents(plan.childMonthlyZar),
        "principal plus two children",
      );
    },
  ],
  [
    "a member's age never changes the rate, only the late-joiner penalty",
    () => {
      // Community rating: the Medical Schemes Act allows only income and dependant
      // counts. Child ages are a category, and age itself only feeds Regulation 13.
      assert.equal("additionalAdultAges" in medicalSearchSchema.shape, false);
      assert.equal("childAges" in medicalSearchSchema.shape, true);
      const byId = (list) => new Map(list.map((option) => [option.planId, option]));
      const base = byId(searchMedical({ children: 1, adults: 2 }).options);
      const covered = byId(
        searchMedical({ children: 1, adults: 2, ageYears: 60, creditableCoverYears: 40 }).options,
      );
      for (const [id, option] of base) {
        // Enough creditable cover: no penalty, so the figure is the rate card exactly.
        assert.equal(covered.get(id).monthlyPremiumZar, option.monthlyPremiumZar, id);
        assert.equal(covered.get(id).lateJoinerPenaltyPct, 0, id);
      }
    },
  ],
  [
    "the late-joiner penalty follows the Regulation 13 bands",
    () => {
      assert.equal(lateJoinerPenaltyPct(35, 0), 0);
      assert.equal(lateJoinerPenaltyPct(36, 0), 5);
      assert.equal(lateJoinerPenaltyPct(39, 0), 5);
      assert.equal(lateJoinerPenaltyPct(40, 0), 25);
      assert.equal(lateJoinerPenaltyPct(50, 0), 50);
      assert.equal(lateJoinerPenaltyPct(60, 0), 75);
      assert.equal(lateJoinerPenaltyPct(50, 5), 25);
      const plan = MEDICAL_PLANS[0];
      const penalty = lateJoinerPenaltyCents(plan, {
        children: 0,
        ageYears: 60,
        creditableCoverYears: 0,
      });
      assert.equal(penalty.pct, 75);
      assert.equal(penalty.cents, Math.round(Math.round(plan.principalMonthlyZar * 100) * 0.75));
      // Unknown history prices no penalty rather than assuming none.
      assert.equal(lateJoinerPenaltyCents(plan, { children: 0, ageYears: 60 }).pct, 0);
    },
  ],
  [
    "extra adults pay the adult-dependant rate, not a loaded age rate",
    () => {
      const plan = MEDICAL_PLANS[0];
      const cents = (zar) => Math.round(zar * 100);
      for (const adults of [2, 3, 4]) {
        near(
          householdPremiumCents(plan, { children: 0, adults }),
          cents(plan.principalMonthlyZar) + (adults - 1) * cents(plan.adultDependantMonthlyZar),
          `${adults} adults`,
        );
      }
    },
  ],
  [
    "more adults never lowers the premium",
    () => {
      for (const plan of MEDICAL_PLANS) {
        const one = householdPremiumCents(plan, { children: 2, adults: 1 });
        const two = householdPremiumCents(plan, { children: 2, adults: 2 });
        const three = householdPremiumCents(plan, { children: 2, adults: 3 });
        assert.ok(one < two && two < three, `${plan.id}: ${one} ${two} ${three}`);
      }
    },
  ],
  [
    "extra children pay the child rate",
    () => {
      const plan = MEDICAL_PLANS[0];
      const cents = (zar) => Math.round(zar * 100);
      for (const children of [1, 3, 5]) {
        near(
          householdPremiumCents(plan, { children }),
          cents(plan.principalMonthlyZar) + children * cents(plan.childMonthlyZar),
          `${children} children`,
        );
      }
    },
  ],
  [
    "the medical schema accepts counts and rejects impossible ones",
    () => {
      assert.equal(medicalSearchSchema.safeParse({ children: 2, adults: 3 }).success, true);
      assert.equal(medicalSearchSchema.safeParse({ children: -1 }).success, false);
      assert.equal(medicalSearchSchema.safeParse({ children: 2, adults: 0 }).success, false);
    },
  ],
  [
    "the decision re-derivation matches the displayed figure",
    () => {
      const input = { children: 2, adults: 2 };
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
      const { options } = searchMedicalYear({ children: 1 });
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
    "more GP visits raise the annual shortfall where GP cover is none",
    () => {
      // Beat1 and Evolve pay no out-of-hospital GP benefit from risk, so each
      // extra modelled visit adds the full benchmark cost; MedMove's CDL
      // chronic cover is in full, so chronic spend alone moves nothing.
      const beat1 = MEDICAL_PLANS.find((row) => row.id === "bestmed-beat1");
      const medmove = MEDICAL_PLANS.find((row) => row.id === "medihelp-medmove");
      assert.ok(beat1 && medmove);
      const base = annualShortfall(beat1);
      const higher = annualShortfall(beat1, {
        gpVisitsPerYear: 10,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: 1250,
      });
      assert.ok(higher > base);
      near(higher - base, 6 * 750, "extra GP visits at no cover");
      assert.equal(
        annualShortfall(medmove, {
          gpVisitsPerYear: 4,
          specialistVisitsPerYear: 2,
          chronicMonthlyZar: 9000,
        }),
        annualShortfall(medmove),
        "CDL chronic cover in full: spend alone adds no shortfall",
      );
    },
  ],
  [
    "household total is the sum of its parts",
    () => {
      const result = householdTotal({
        children: 2,
        adults: 3,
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
      const members = { children: 2, adults: 2 };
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
    "an unpriced household line is named, not silently dropped",
    () => {
      const ceiling = Math.max(...CREDIT_OFFERS.map((offer) => offer.maxPrincipalZar));
      const result = householdTotal({
        children: 0,
        monthlyBudgetZar: 50_000,
        loan: { principalZar: ceiling + 1000, termMonths: 12 },
      });
      assert.ok(
        result.unpriced.some((row) => row.category === "credit"),
        "credit not named",
      );
      assert.ok(
        result.caveats.some((line) => /omit.*credit/i.test(line)),
        "no caveat",
      );
      assert.ok(
        result.parts.every((part) => part.category !== "credit"),
        "credit was priced",
      );
    },
  ],
  [
    "an over-range loan says what the lenders can price",
    () => {
      const ceiling = Math.max(...CREDIT_OFFERS.map((offer) => offer.maxPrincipalZar));
      const result = searchCredit({ principalZar: ceiling + 1000, termMonths: 12 });
      assert.equal(result.options.length, 0);
      assert.equal(result.maxPrincipalZar, ceiling);
      assert.equal(
        result.maxTermMonths,
        Math.max(...CREDIT_OFFERS.map((offer) => offer.maxTermMonths)),
      );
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
  [
    "a scheme charges only its capped number of children",
    () => {
      const capped = MEDICAL_PLANS.find((plan) => plan.maxChargedChildren !== undefined);
      assert.ok(capped, "no plan publishes a child cap");
      const cap = capped.maxChargedChildren;
      assert.equal(
        householdPremiumCents(capped, { children: cap + 2 }),
        householdPremiumCents(capped, { children: cap }),
        `${capped.id}: a child beyond the cap was charged`,
      );
      assert.ok(
        householdPremiumCents(capped, { children: cap }) >
          householdPremiumCents(capped, { children: cap - 1 }),
        `${capped.id}: the last charged child was free`,
      );
    },
  ],
  [
    "a dependant over the scheme's child age pays the adult rate",
    () => {
      const plan = MEDICAL_PLANS.find((row) => row.childRateBelowAge !== undefined);
      assert.ok(plan, "no plan publishes a child age");
      const limit = plan.childRateBelowAge;
      const cents = (zar) => Math.round(zar * 100);
      near(
        householdPremiumCents(plan, { children: 1, childAges: [limit] }),
        cents(plan.principalMonthlyZar) + cents(plan.adultDependantMonthlyZar),
        "at the limit",
      );
      near(
        householdPremiumCents(plan, { children: 1, childAges: [limit - 1] }),
        cents(plan.principalMonthlyZar) + cents(plan.childMonthlyZar),
        "below the limit",
      );
      // A dependant classified as an adult is not counted against the child cap.
      if (plan.maxChargedChildren) {
        const count = plan.maxChargedChildren + 1;
        near(
          householdPremiumCents(plan, {
            children: count,
            childAges: Array.from({ length: count }, () => limit),
          }),
          cents(plan.principalMonthlyZar) + count * cents(plan.adultDependantMonthlyZar),
          "adults classified from children",
        );
      }
    },
  ],
  [
    "every medical row is dated, sourced and versioned",
    () => {
      for (const plan of MEDICAL_PLANS) {
        assert.match(plan.effectiveFrom, /^\d{4}-\d{2}-\d{2}$/, `${plan.id}: effectiveFrom`);
        assert.ok(plan.rateCardVersion.length > 0, `${plan.id}: rateCardVersion`);
        assert.match(plan.sourceUrl, /^https:\/\//, `${plan.id}: sourceUrl`);
      }
    },
  ],
  [
    "every medical rate card is current",
    () => {
      // A row older than a year must fail the build rather than quietly pricing a
      // new year at last year's rates. Refresh the data or move the row out.
      for (const plan of MEDICAL_PLANS) {
        assert.ok(
          rateCardIsCurrent(plan),
          `${plan.scheme} ${plan.plan}: the rate card effective ${plan.effectiveFrom} is from a previous year`,
        );
      }
      // A card from last year is refused the moment the year turns, even if it
      // would still be inside a rolling twelve months.
      const stale = { ...MEDICAL_PLANS[0], effectiveFrom: "2025-12-31" };
      assert.equal(rateCardIsCurrent(stale, new Date("2026-01-01T00:00:00Z")), false);
      assert.equal(rateCardIsCurrent(stale, new Date("2025-12-31T00:00:00Z")), true);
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
