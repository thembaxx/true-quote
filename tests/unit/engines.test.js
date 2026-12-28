// Invariants the money engine must hold, asserted on the live code.
// Run with `pnpm check:engines`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

// The app modules are imported dynamically: static imports are linked before the
// alias hooks run, and the engine uses "@/..." specifiers.
import { MEDICAL_PLANS, rateCardIsCurrent } from "@/lib/data/medical-schemes";
import {
  annualShortfall,
  householdPremiumCents,
  lateJoinerPenaltyCents,
  lateJoinerPenaltyPct,
  outOfPocket,
  searchMedical,
  searchMedicalYear,
} from "@/lib/engine/medical";
import { insuranceSearchSchema, medicalSearchSchema } from "@/lib/inputs";
import { searchInsurance } from "@/lib/engine/insurance";
import {
  CREDIT_OFFERS,
  NCA_INITIATION_CAP_ZAR,
  NCA_SERVICE_FEE_CAP_ZAR,
} from "@/lib/data/credit-offers";
import { creditOption, searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { searchCreditCard, searchCreditCards, cardPayoff } from "@/lib/engine/credit-card";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { householdTotal } from "@/lib/engine/household";
import {
  amortizedPaymentCents,
  formatZar,
  scheduleTotalCents,
  toCents,
  toZar,
} from "@/lib/engine/money";
import { insuranceMonthlyCents } from "@/lib/engine/insurance";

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
      // Unknown history is absent, not a displayed R0 penalty.
      assert.equal(lateJoinerPenaltyCents(plan, { children: 0, ageYears: 60 }), null);
      assert.equal(lateJoinerPenaltyCents(plan, { children: 0 }), null);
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
        admissionsPerYear: 0,
      });
      assert.ok(higher > base);
      near(higher - base, 6 * 750, "extra GP visits at no cover");
      assert.equal(
        annualShortfall(medmove, {
          gpVisitsPerYear: 4,
          specialistVisitsPerYear: 2,
          chronicMonthlyZar: 9000,
          admissionsPerYear: 0,
        }),
        annualShortfall(medmove),
        "CDL chronic cover in full: spend alone adds no shortfall",
      );
    },
  ],
  [
    "specialist family structures price as the fine print states them",
    () => {
      const byId = (id) => MEDICAL_PLANS.find((plan) => plan.id === id);
      const bonitas = byId("bonitas-bonstart-plus");
      const medihelp = byId("medihelp-medmove");
      // Bonitas (2027 brochure): "Limited to 2 visits per family up to R2 590", then
      // the R285 co-payment per visit. At the R1 600 typical cost the covered pair
      // leaves R3 200 − R2 590 = R610 to the family, not R285 from the first visit.
      assert.equal(outOfPocket(bonitas, "specialist").outOfPocketZar, 0);
      assert.equal(
        annualShortfall(bonitas, {
          gpVisitsPerYear: 0,
          specialistVisitsPerYear: 4,
          chronicMonthlyZar: 0,
          admissionsPerYear: 0,
        }),
        1180,
      );
      // Medihelp: the scheme pays the first R1 100 of specialist costs per family per
      // year (Member Guide 2027), so a R1 600 visit leaves R500, and twelve visits
      // leave 12 × R1 600 − R1 100 — not 31% of every visit forever.
      assert.equal(outOfPocket(medihelp, "specialist").outOfPocketZar, 500);
      assert.equal(
        annualShortfall(medihelp, {
          gpVisitsPerYear: 0,
          specialistVisitsPerYear: 12,
          chronicMonthlyZar: 0,
          admissionsPerYear: 0,
        }),
        18100,
      );
    },
  ],
  [
    "Bestmed's child rate ends at the brochure's under-24 line",
    () => {
      // Beat1 brochure 2027: "Dependants under the age of 24 years are regarded as
      // child dependants" — so 23 pays the child rate and 24 pays the adult rate.
      const beat1 = MEDICAL_PLANS.find((row) => row.id === "bestmed-beat1");
      assert.ok(beat1);
      const cents = (zar) => Math.round(zar * 100);
      near(
        householdPremiumCents(beat1, { children: 1, childAges: [23] }),
        cents(beat1.principalMonthlyZar) + cents(beat1.childMonthlyZar),
        "age 23 is a child dependant",
      );
      near(
        householdPremiumCents(beat1, { children: 1, childAges: [24] }),
        cents(beat1.principalMonthlyZar) + cents(beat1.adultDependantMonthlyZar),
        "age 24 is an adult dependant",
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
          option.monthlyInstalmentZar +
            option.monthlyServiceFeeZar +
            (option.monthlyCreditLifeZar ?? 0),
          "credit monthly total",
        );
      }
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].totalCostZar >= options[i - 1].totalCostZar);
      }
    },
  ],
  [
    "direct engine calls with degenerate inputs stay finite and whole",
    () => {
      // The tool schemas bound these in-app; a direct caller passing NaN or fractions
      // must still not produce Infinity instalments, a 75% penalty for missing history,
      // or 1.5 dependants.
      assert.equal(lateJoinerPenaltyPct(Number.NaN, 0), 0);
      assert.equal(amortizedPaymentCents(1_000_000, 12, 0), 0);
      assert.ok(Number.isFinite(amortizedPaymentCents(1_000_000, Number.NaN, 12)));
      assert.ok(Number.isFinite(insuranceMonthlyCents(INSURANCE_PLANS[0], Number.NaN, 40)));
      const plan = MEDICAL_PLANS[0];
      assert.equal(
        householdPremiumCents(plan, { children: 1.9, adults: 1.9 }),
        householdPremiumCents(plan, { children: 1, adults: 1 }),
      );
      assert.ok(
        Number.isFinite(householdPremiumCents(plan, { children: Number.NaN, adults: Number.NaN })),
      );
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
    "provider, tier and limit filters narrow every search the same way",
    () => {
      const saverOnly = searchMedical({ children: 1, tiers: ["saver"] }).options;
      assert.ok(saverOnly.length >= 1 && saverOnly.every((o) => o.tier === "saver"));
      const bonitas = searchMedical({ children: 1, providers: ["Bonitas"] }).options;
      assert.equal(bonitas.length, 1);
      assert.equal(bonitas[0].scheme, "Bonitas");
      const discovery = searchMedical({ children: 1, providers: ["discovery"] }).options;
      assert.ok(discovery.every((o) => o.scheme === "Discovery Health"));
      const two = searchMedical({ children: 1, limit: 2 }).options;
      assert.equal(two.length, 2);
      assert.ok(two[1].monthlyPremiumZar >= two[0].monthlyPremiumZar);

      const nakedPhone = searchInsurance({
        product: "phone",
        sumInsuredZar: 12000,
        ageYears: 35,
        providers: ["Naked"],
      }).quotes;
      assert.equal(nakedPhone.length, 1);
      assert.equal(nakedPhone[0].provider, "Naked");

      const oneLoan = searchCredit({ principalZar: 50000, termMonths: 36, limit: 1 }).options;
      assert.equal(oneLoan.length, 1);
      const oneHome = searchHomeLoan({
        principalZar: 2000000,
        termMonths: 240,
        providers: ["FNB"],
      }).options;
      assert.equal(oneHome.length, 1);
      assert.equal(oneHome[0].lender, "FNB");
    },
  ],
  [
    "structured co-payments appear verbatim in the plan's own fine print",
    () => {
      for (const plan of MEDICAL_PLANS) {
        for (const [field, value] of [
          ["gpCopayZar", plan.gpCopayZar],
          ["specialistCopayZar", plan.specialistCopayZar],
          ["admissionCopayZar", plan.admissionCopayZar],
        ]) {
          if (value === undefined) continue;
          const squash = (s) => s.replace(/[\s\u00a0\u202f]+/g, "");
          assert.ok(
            squash(plan.finePrintCatch).includes(squash(formatZar(value))),
            `${plan.id} ${field}=${value} is not stated in its fine print`,
          );
        }
      }
      for (const plan of MEDICAL_PLANS) {
        if (plan.dayToDayNote !== undefined) {
          assert.ok(
            plan.finePrintCatch.includes(plan.dayToDayNote),
            `${plan.id} dayToDayNote is not verbatim from its fine print`,
          );
        }
        if (plan.waitingPeriodNote !== undefined) {
          assert.ok(
            plan.finePrintCatch.includes(plan.waitingPeriodNote),
            `${plan.id} waitingPeriodNote is not verbatim from its fine print`,
          );
        }
      }
      const bonitas = searchMedical({ children: 0 }).options.find(
        (option) => option.planId === "bonitas-bonstart-plus",
      );
      assert.equal(bonitas.gpCopayZar, 80);
      assert.equal(bonitas.admissionCopayZar, 1290);
      assert.equal(bonitas.dayToDayNote, "Network GP visits unlimited");
    },
  ],
  [
    "a stated co-payment prices the member share, not a cover-share residual",
    () => {
      const bonitas = MEDICAL_PLANS.find((row) => row.id === "bonitas-bonstart-plus");
      const discovery = MEDICAL_PLANS.find((row) => row.id === "discovery-essential-smart");
      assert.ok(bonitas && discovery);
      // Guide-stated co-payments, not 11%/1% residuals of the benchmark.
      assert.equal(outOfPocket(bonitas, "gp_visit").outOfPocketZar, 80);
      assert.equal(outOfPocket(bonitas, "hospital_admission").outOfPocketZar, 1290);
      assert.equal(outOfPocket(discovery, "hospital_admission").outOfPocketZar, 8050);
      // Admissions enter the annual gap only when stated, at the co-payment.
      const withAdmission = annualShortfall(bonitas, {
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: 1250,
        admissionsPerYear: 1,
      });
      const without = annualShortfall(bonitas, {
        gpVisitsPerYear: 4,
        specialistVisitsPerYear: 2,
        chronicMonthlyZar: 1250,
        admissionsPerYear: 0,
      });
      near(withAdmission - without, 1290, "one stated admission at the network co-payment");
    },
  ],
  [
    "unknown history and partial child ages never masquerade as priced facts",
    () => {
      const option = searchMedical({ children: 2 }).options[0];
      assert.equal(option.lateJoinerPenaltyZar, undefined);
      assert.equal(option.lateJoinerPenaltyPct, undefined);
      // Partial age lists are rejected at the shared schema boundary.
      assert.equal(medicalSearchSchema.safeParse({ children: 3, childAges: [8] }).success, false);
      assert.equal(medicalSearchSchema.safeParse({ children: 3 }).success, true);
      assert.equal(
        medicalSearchSchema.safeParse({ children: 3, childAges: [8, 9, 10] }).success,
        true,
      );
      // Age is required for every insurance product except phone.
      assert.equal(
        insuranceSearchSchema.safeParse({ product: "car", sumInsuredZar: 300000 }).success,
        false,
      );
      assert.equal(
        insuranceSearchSchema.safeParse({ product: "phone", sumInsuredZar: 12000 }).success,
        true,
      );
      assert.equal(
        insuranceSearchSchema.safeParse({ product: "car", sumInsuredZar: 300000, ageYears: 40 })
          .success,
        true,
      );
    },
  ],
  [
    "home loan totals add up and the balance trend settles at the term end",
    () => {
      const { options } = searchHomeLoan({ principalZar: 2_000_000, termMonths: 240 });
      assert.ok(options.length > 0);
      for (const option of options) {
        near(
          option.monthlyTotalZar,
          option.monthlyInstalmentZar + option.monthlyFeeZar,
          "home loan monthly total",
        );
        // The total is the exact schedule sum (final month settles the rounding residue),
        // which sits within a few rand of instalment × term — not an approximation of it.
        near(
          option.totalRepayableZar,
          option.initiationFeeZar +
            toZar(
              scheduleTotalCents(
                toCents(2_000_000),
                option.annualRatePct,
                toCents(option.monthlyTotalZar),
                240,
                toCents(option.monthlyFeeZar),
              ),
            ),
          "home loan total repayable is the exact schedule sum",
        );
        near(option.totalCostZar, option.totalRepayableZar - 2_000_000, "home loan cost identity");
        assert.ok(option.totalCostZar > 0, "home loan cost of credit must be positive");
        assert.ok(option.balanceTrend.length >= 3);
        assert.equal(option.balanceTrend[0].balanceZar, 2_000_000);
        assert.equal(option.balanceTrend.at(-1).balanceZar, 0);
        for (let i = 1; i < option.balanceTrend.length; i += 1) {
          assert.ok(
            option.balanceTrend[i].balanceZar <= option.balanceTrend[i - 1].balanceZar,
            "home loan balance must never rise",
          );
        }
        assert.equal(option.balanceTrendRateUp.length, option.balanceTrend.length);
        assert.equal(option.balanceTrendRateUp.at(-1).balanceZar, 0);
        option.balanceTrendRateUp.forEach((point, i) => {
          assert.equal(point.label, option.balanceTrend[i].label);
          assert.ok(
            point.balanceZar >= option.balanceTrend[i].balanceZar - 0.005,
            "the +2% scenario balance must never sit below the base path",
          );
        });
      }
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].totalCostZar >= options[i - 1].totalCostZar);
      }
    },
  ],
  [
    "credit card payoff settles, and a payment under interest plus fee never does",
    () => {
      const { options } = searchCreditCard({ balanceZar: 40000, monthlyPaymentZar: 2500 });
      assert.ok(options.length > 0);
      for (const option of options) {
        assert.ok(option.monthsToSettle > 0 && option.monthsToSettle <= 600);
        assert.ok(option.totalCostZar > 0, "card cost must be positive");
        near(option.totalRepayableZar, 40000 + option.totalCostZar, "card total repayable");
        assert.equal(option.balanceTrend.at(-1).balanceZar, 0);
      }
      const tiny = searchCreditCard({ balanceZar: 100000, monthlyPaymentZar: 500 });
      assert.equal(tiny.options.length, 0);
      assert.ok(tiny.neverSettlesCount > 0 || tiny.excludedCount > 0);
      const payoff = cardPayoff(
        {
          annualRatePct: CREDIT_CARD_OFFERS[0].maxAnnualRatePct,
          monthlyFeeZar: CREDIT_CARD_OFFERS[0].monthlyFeeZar,
        },
        10000,
        100,
      );
      assert.equal(payoff.settleable, false);
    },
  ],
  [
    "credit card payoff prices a balance below every card's opening minimum",
    () => {
      // The minimum opening limit governs opening a new card, not paying down a balance
      // already owed: R500 settles on the dataset's cards rather than excluding all three.
      const small = searchCreditCard({ balanceZar: 500, monthlyPaymentZar: 100 });
      assert.ok(small.options.length > 0);
      assert.equal(
        small.excludedCount,
        CREDIT_CARD_OFFERS.filter((o) => o.maxAnnualRatePct === undefined).length,
      );
      // The caveat counts what is actually shown after provider/limit filtering.
      const limited = searchCreditCard({ balanceZar: 10000, monthlyPaymentZar: 1000, limit: 1 });
      assert.equal(limited.options.length, 1);
      assert.ok(limited.caveats.some((caveat) => caveat.includes("Showing 1 of")));
    },
  ],
  [
    "household annualises a loan ending inside the year by its actual months",
    () => {
      const loan = { principalZar: 50000, termMonths: 6 };
      const cheapest = searchCredit(loan).options[0];
      const result = householdTotal({ children: 0, monthlyBudgetZar: 20000, loan });
      const credit = result.parts.find((part) => part.category === "credit");
      assert.ok(credit);
      near(credit.annualZar, cheapest.totalRepayableZar, "six-month loan inside its first year");
      assert.ok(
        credit.annualZar < cheapest.monthlyTotalZar * 12,
        "must not invent six more instalments",
      );
    },
  ],
  [
    "a wanted card limit compares fees without promising approval",
    () => {
      const { options, desiredLimitZar, maxLimitZar } = searchCreditCards({
        desiredLimitZar: 5000,
      });
      assert.equal(desiredLimitZar, 5000);
      assert.equal(maxLimitZar, Math.max(...CREDIT_CARD_OFFERS.map((o) => o.maxLimitZar ?? 0)));
      assert.equal(options.length, CREDIT_CARD_OFFERS.length);
      assert.deepEqual(
        new Set(options.map((o) => o.lender)),
        new Set(CREDIT_CARD_OFFERS.map((o) => o.issuer)),
      );
      for (const option of options) {
        assert.ok(option.maxLimitZar === undefined || option.maxLimitZar >= 5000);
        assert.ok(option.monthlyFeeZar > 0);
        assert.equal(option.annualRatePct, undefined);
        // No payoff is modelled for a wanted limit: nothing spent is known.
        assert.equal(option.monthsToSettle, undefined);
        assert.equal(option.totalCostZar, undefined);
      }
      for (let i = 1; i < options.length; i += 1) {
        assert.ok(options[i].monthlyFeeZar >= options[i - 1].monthlyFeeZar);
      }
      // A known ceiling excludes the issuer. Unknown limits carry no approval promise.
      assert.ok(
        searchCreditCards({ desiredLimitZar: maxLimitZar + 50000 }).options.every(
          (o) => o.maxLimitZar === undefined,
        ),
      );
      // A named bank narrows the search to that bank alone.
      const only = searchCreditCards({ desiredLimitZar: 5000, providers: ["Capitec"] });
      assert.deepEqual(
        only.options.map((o) => o.lender),
        ["Capitec"],
      );
    },
  ],
  [
    "phone insurance quotes exist and are sorted cheapest first, with or without age",
    () => {
      const { quotes } = searchInsurance({ product: "phone", sumInsuredZar: 12000, ageYears: 35 });
      const ageless = searchInsurance({ product: "phone", sumInsuredZar: 12000 });
      assert.deepEqual(
        ageless.quotes.map((q) => q.monthlyPremiumZar),
        quotes.map((q) => q.monthlyPremiumZar),
        "phone premiums must not depend on the age default",
      );
      assert.ok(ageless.caveats.some((line) => /age was not collected/i.test(line)));
      assert.ok(quotes.length >= 2, "phone quotes missing");
      assert.ok(quotes.every((quote) => quote.product === "phone"));
      for (let i = 1; i < quotes.length; i += 1) {
        assert.ok(quotes[i].monthlyPremiumZar >= quotes[i - 1].monthlyPremiumZar);
      }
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
  [
    "with no budget given, no option claims to be within one",
    () => {
      // A budget verdict against a budget nobody stated is an invented figure:
      // the flag is absent, and a stated budget is the only thing that sets it.
      for (const option of searchMedical({ children: 2, adults: 2 }).options) {
        assert.equal(option.withinBudget, undefined, option.planId);
      }
      for (const option of searchMedicalYear({ children: 2, adults: 2 }).options) {
        assert.equal(option.withinBudget, undefined, option.planId);
      }
      for (const quote of searchInsurance({ product: "car", sumInsuredZar: 250000, ageYears: 40 })
        .quotes) {
        assert.equal(quote.withinBudget, undefined, quote.planId);
      }
      for (const option of searchCredit({ principalZar: 50000, termMonths: 24 }).options) {
        assert.equal(option.withinBudget, undefined, option.offerId);
      }
      for (const option of searchCreditCard({ balanceZar: 10000, monthlyPaymentZar: 1000 })
        .options) {
        assert.equal(option.withinBudget, undefined, option.offerId);
      }
      for (const option of searchHomeLoan({ principalZar: 1000000, termMonths: 240 }).options) {
        assert.equal(option.withinBudget, undefined, option.offerId);
      }
      // And a stated budget still produces the verdict, both ways.
      const priced = searchMedical({ children: 0, maxMonthlyBudgetZar: 1 }).options[0];
      assert.equal(priced.withinBudget, false);
      const roomy = searchMedical({ children: 0, maxMonthlyBudgetZar: 100000 }).options[0];
      assert.equal(roomy.withinBudget, true);
    },
  ],
  [
    "no dataset copy ranks rows against each other",
    () => {
      // A superlative in static copy ("lowest premium", "highest rate in this
      // group") is a claim about an outcome that depends on the household:
      // it was false for at least one real configuration. Rows state their own
      // figures; ranking belongs to the sorted results, never to the copy.
      const ranking = /\b(lowest|highest|cheapest|largest)\b|in this group/i;
      const rows = [
        ...MEDICAL_PLANS,
        ...INSURANCE_PLANS,
        ...CREDIT_OFFERS,
        ...CREDIT_CARD_OFFERS,
        ...HOME_LOAN_OFFERS,
      ];
      for (const row of rows) {
        assert.ok(!ranking.test(row.highlight), `${row.id} highlight: ${row.highlight}`);
        assert.ok(!ranking.test(row.finePrintCatch), `${row.id} catch: ${row.finePrintCatch}`);
      }
    },
  ],
];

describe("engine invariants", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
