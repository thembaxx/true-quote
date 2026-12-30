import {
  INSURANCE_PRODUCT_OPTIONS,
  comparisonChoices,
  type PickerField,
} from "./intake";
import { quoteKinds, quoteProducts } from "./quote-products";
import { PRODUCTS } from "./products";

/**
 * Plain-language one-liners for the picker choices, drawn from the labels and
 * terms already registered in quoteProducts and PRODUCTS. No new product,
 * provider or figure is introduced here.
 */
const DESCRIPTIONS: Record<string, string> = {
  car: "Car and vehicle cover",
  building: "Home building insurance",
  contents: "Household contents cover",
  life: "Life cover",
  phone: "Phone or gadget cover",
  personal: "Borrow cash, unsecured",
  home: "Mortgage bond for a home",
  limit: "New card, compare fees",
  payoff: "Settle an existing card balance",
  all: "Every medical aid plan",
  hospital: "Hospital stays only, not day-to-day",
  saver: "Hospital plus a day-to-day savings account",
  "insurance-quote": "Check premiums and excess on a policy",
  "home-agreement": "Check a home loan agreement",
  "loan-agreement": "Check a personal loan quote",
  "card-statement": "Check a credit card statement",
  "vehicle-finance": "Car finance with a balloon payment",
  "debt-consolidation": "Combine debt repayments",
  "funeral-cover": "Family funeral policy",
  "gap-cover": "Medical shortfall cover",
};

const CATEGORY_GROUPS: Record<PickerField, string> = {
  insuranceProduct: "Insurance",
  medicalPlanType: "Medical aid",
  loanProduct: "Credit",
  creditProduct: "Credit",
};

export interface PickerOption {
  value: string;
  label: string;
  description: string;
  terms: string;
  group: string;
}

const insurance = INSURANCE_PRODUCT_OPTIONS.map(({ value, label }) => {
  const product = PRODUCTS.find((item) => item.insuranceProduct === value);
  return {
    value,
    label,
    terms: [product?.label, ...(product?.keywords ?? [])].join(" ").toLowerCase(),
  };
});

/** Choices for a picker field, grouped into the field's own category and local checks. */
export function pickerChoices(field: PickerField): PickerOption[] {
  const category =
    field === "insuranceProduct" ? "insurance" : field === "medicalPlanType" ? null : "credit";
  const checks = quoteKinds.filter((kind) => quoteProducts[kind].category === category);
  const primary = field === "insuranceProduct" ? insurance : comparisonChoices[field];
  const group = CATEGORY_GROUPS[field];
  return [
    ...primary.map((item) => ({
      value: item.value,
      label: item.label,
      description: DESCRIPTIONS[item.value] ?? item.label,
      terms: item.terms,
      group,
    })),
    ...checks.map((value) => ({
      value,
      label: quoteProducts[value].label,
      description: DESCRIPTIONS[value] ?? quoteProducts[value].terms,
      terms: quoteProducts[value].terms,
      group: "Local checks",
    })),
  ];
}

export interface PickerHelp {
  title: string;
  items: { label: string; description: string }[];
}

/** "Not sure which one?" help for the two type questions where the terms trip people up. */
export function pickerHelp(field: PickerField): PickerHelp | null {
  if (field !== "insuranceProduct" && field !== "medicalPlanType") return null;
  return {
    title: field === "insuranceProduct" ? "Not sure which cover?" : "Not sure which plan type?",
    items: pickerChoices(field)
      .filter((item) => item.group !== "Local checks")
      .map(({ label, description }) => ({ label, description })),
  };
}

/** Empty-state hint shown with the "Show all types" reset. */
export const PICKER_EMPTY_HINT = 'No match. Try "hospital plan" or "car insurance".';
