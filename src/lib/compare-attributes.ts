import {
  CREDIT_OFFERS,
  NCA_INITIATION_CAP_ZAR,
  NCA_SERVICE_FEE_CAP_ZAR,
} from "@/lib/data/credit-offers";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { currentHomeLoans } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { diffOptions, type ComparableAttribute, type ComparableOption } from "@/lib/compare";
import type { Category } from "@/lib/verify/grounding";

/**
 * Attribute-level comparison rows, built deterministically from the rate
 * tables by product id. The generative CompareTableCard supplies only the
 * ids, category and ordering; every value here is read from the dataset row
 * the id names, so the table cannot drift from the cards above it. A field
 * a row does not publish stays null and renders as "Not published".
 */

export interface CompareOptionView {
  id: string;
  provider: string;
  name: string;
  option: ComparableOption;
}

export const TIER_LABEL: Record<string, string> = {
  "hospital-only": "Hospital only",
  saver: "Saver",
  comprehensive: "Comprehensive",
};

function medicalOption(planId: string): CompareOptionView | null {
  const plan = MEDICAL_PLANS.find((item) => item.id === planId);
  if (!plan) return null;
  const attributes: ComparableAttribute[] = [
    {
      key: "tier",
      label: "Plan tier",
      importance: 50,
      format: "text",
      value: TIER_LABEL[plan.tier] ?? plan.tier,
    },
    {
      key: "admissionCoverPct",
      label: "Hospital cover",
      importance: 10,
      regulated: true,
      format: "count",
      value: plan.cover.hospital,
    },
    {
      key: "dayClinicCoverPct",
      label: "Day clinic cover",
      importance: 20,
      regulated: true,
      format: "count",
      value: plan.cover.dayClinic,
    },
    { key: "gpCoverPct", label: "GP cover", importance: 30, format: "count", value: plan.cover.gp },
    {
      key: "specialistCoverPct",
      label: "Specialist cover",
      importance: 40,
      format: "count",
      value: plan.cover.specialist,
    },
    {
      key: "chronicMedsCoverPct",
      label: "Chronic medicine cover",
      importance: 45,
      format: "count",
      value: plan.cover.chronicMeds,
    },
    {
      key: "maxChargedChildren",
      label: "Children charged for (max)",
      importance: 60,
      format: "count",
      value: plan.maxChargedChildren ?? null,
    },
    {
      key: "childRateBelowAge",
      label: "Child rate below age",
      importance: 70,
      format: "count",
      value: plan.childRateBelowAge ?? null,
    },
  ];
  return {
    id: plan.id,
    provider: plan.scheme,
    name: plan.plan,
    option: { id: plan.id, attributes },
  };
}

function insuranceOption(planId: string): CompareOptionView | null {
  const plan = INSURANCE_PLANS.find((item) => item.id === planId);
  if (!plan) return null;
  const attributes: ComparableAttribute[] = [
    {
      key: "excessZar",
      label: "Excess per claim",
      importance: 10,
      regulated: true,
      format: "money",
      value: plan.excessZar,
    },
    {
      key: "ratePerMille",
      label: "Rate per R1 000 of cover a year",
      importance: 20,
      format: "money",
      value: plan.ratePerMille,
    },
    {
      key: "minMonthlyZar",
      label: "Minimum monthly premium",
      importance: 30,
      format: "money",
      value: plan.minMonthlyZar,
    },
    {
      key: "over60SurchargePct",
      label: "Over-60 surcharge",
      importance: 40,
      format: "count",
      value: plan.over60SurchargePct,
    },
  ];
  return {
    id: plan.id,
    provider: plan.provider,
    name: plan.plan,
    option: { id: plan.id, attributes },
  };
}

function homeLoanOption(offerId: string): CompareOptionView | null {
  const offer = currentHomeLoans().find((item) => item.id === offerId);
  if (!offer) return null;
  const attributes: ComparableAttribute[] = [
    {
      key: "initiationFeeZar",
      label: "Upfront initiation fee",
      importance: 15,
      format: "money",
      value: offer.initiationFeeZar,
    },
    {
      key: "annualRatePct",
      label: "SARB prime scenario",
      importance: 10,
      regulated: true,
      format: "count",
      value: offer.annualRatePct,
    },
    {
      key: "maxPrincipalZar",
      label: "Calculator maximum",
      importance: 20,
      format: "money",
      value: offer.maxPrincipalZar,
    },
    {
      key: "maxTermMonths",
      label: "Calculator term limit (months)",
      importance: 30,
      format: "count",
      value: offer.maxTermMonths,
    },
    {
      key: "monthlyFeeZar",
      label: "Account fee a month",
      importance: 40,
      regulated: true,
      format: "money",
      value: offer.monthlyFeeZar,
    },
  ];
  return {
    id: offer.id,
    provider: offer.lender,
    name: offer.product,
    option: { id: offer.id, attributes },
  };
}

function creditCardOption(offerId: string): CompareOptionView | null {
  const offer = CREDIT_CARD_OFFERS.find((item) => item.id === offerId);
  if (!offer) return null;
  const attributes: ComparableAttribute[] = [
    {
      key: "annualRatePct",
      label: "Upper annual rate",
      importance: 10,
      regulated: true,
      format: "count",
      value: offer.maxAnnualRatePct ?? null,
    },
    {
      key: "monthlyFeeZar",
      label: "Account fee a month",
      importance: 20,
      regulated: true,
      format: "money",
      value: offer.monthlyFeeZar,
    },
    {
      key: "maxLimitZar",
      label: "Highest limit",
      importance: 30,
      format: "money",
      value: offer.maxLimitZar ?? null,
    },
    {
      key: "initiationFeeZar",
      label: "Opening fee (exact)",
      importance: 40,
      format: "money",
      value: offer.initiationFeeZar ?? null,
    },
  ];
  return {
    id: offer.id,
    provider: offer.issuer,
    name: offer.product,
    option: { id: offer.id, attributes },
  };
}

function creditOption(offerId: string): CompareOptionView | null {
  const homeLoan = homeLoanOption(offerId);
  if (homeLoan) return homeLoan;
  const card = creditCardOption(offerId);
  if (card) return card;
  const offer = CREDIT_OFFERS.find((item) => item.id === offerId);
  if (!offer) return null;
  const attributes: ComparableAttribute[] = [
    {
      key: "annualRatePct",
      label: "Upper scenario rate",
      importance: 10,
      regulated: true,
      format: "count",
      value: offer.annualRatePct,
    },
    {
      key: "initiationFeeZar",
      label: "Initiation fee",
      importance: 20,
      regulated: true,
      format: "money",
      value: Math.min(offer.initiationFeeZar, NCA_INITIATION_CAP_ZAR),
    },
    {
      key: "serviceFeeZar",
      label: "Service fee a month",
      importance: 30,
      regulated: true,
      format: "money",
      value: Math.min(offer.serviceFeeZar, NCA_SERVICE_FEE_CAP_ZAR),
    },
    {
      key: "maxPrincipalZar",
      label: "Most you can borrow",
      importance: 40,
      format: "money",
      value: offer.maxPrincipalZar,
    },
    {
      key: "maxTermMonths",
      label: "Longest term (months)",
      importance: 50,
      format: "count",
      value: offer.maxTermMonths,
    },
  ];
  return {
    id: offer.id,
    provider: offer.lender,
    name: offer.product,
    option: { id: offer.id, attributes },
  };
}

/** The comparable options for a category, in the order the ids were given. Unknown ids are dropped. */
export function buildComparableOptions(
  category: Category,
  productIds: readonly string[],
): CompareOptionView[] {
  const build =
    category === "medical"
      ? medicalOption
      : category === "insurance"
        ? insuranceOption
        : creditOption;
  const views: CompareOptionView[] = [];
  for (const id of productIds) {
    const view = build(id);
    if (view && !views.some((item) => item.id === view.id)) views.push(view);
  }
  return views;
}

/** One deductible or co-payment charge, read straight from the rate rows. */
export interface ChargeRow {
  key: string;
  label: string;
  /** One entry per compared option; null when the row publishes no rand amount. */
  values: Record<string, number | null>;
}

function chargeValues(
  ids: readonly string[],
  read: (id: string) => number | undefined,
): Record<string, number | null> {
  return Object.fromEntries(ids.map((id) => [id, read(id) ?? null]));
}

/**
 * The deductible and co-payment charges to show side-by-side for a category:
 * the excess on an insurance claim, and the admission, GP and specialist
 * co-payments a medical plan states as a rand amount. A field the rate row
 * does not publish stays null (never zero), and a charge no option publishes
 * is dropped. Other categories charge neither, so they get no rows.
 */
export function buildChargeRows(
  category: Category,
  views: readonly CompareOptionView[],
): ChargeRow[] {
  const ids = views.map((view) => view.id);
  const rows: ChargeRow[] = [];

  if (category === "insurance") {
    rows.push({
      key: "excessZar",
      label: "Excess per claim",
      values: chargeValues(ids, (id) => INSURANCE_PLANS.find((item) => item.id === id)?.excessZar),
    });
  } else if (category === "medical") {
    const plan = (id: string) => MEDICAL_PLANS.find((item) => item.id === id);
    rows.push({
      key: "admissionCopayZar",
      label: "Hospital admission co-payment",
      values: chargeValues(ids, (id) => plan(id)?.admissionCopayZar),
    });
    rows.push({
      key: "gpCopayZar",
      label: "GP co-payment",
      values: chargeValues(ids, (id) => plan(id)?.gpCopayZar),
    });
    rows.push({
      key: "specialistCopayZar",
      label: "Specialist co-payment",
      values: chargeValues(ids, (id) => plan(id)?.specialistCopayZar),
    });
  }

  return rows.filter((row) => Object.values(row.values).some((value) => typeof value === "number"));
}

/** Differing, shared and missing attributes across the given views, via the shared diff. */
export function compareViews(views: readonly CompareOptionView[]) {
  return diffOptions(views.map((view) => view.option));
}
