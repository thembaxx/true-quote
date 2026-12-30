import { personalLoanLimitZar, readRand, termOptions } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";
import { PROVINCES, type Profile } from "@/lib/profile";
import {
  isUnregisteredKindAsk,
  isUnsupportedProductAsk,
  quoteChecks,
  productsForText,
  INSURANCE_PRODUCTS,
} from "@/lib/products";

/**
 * Intake field registry.
 *
 * The intake card collects only details the engines can price: dependant counts,
 * a budget ceiling, chronic spend, province for network notes, self-employment for
 * credit caveats, and the insurance and loan amounts. A medical scheme may not
 * charge more for an older member, so age is never collected for medical pricing.
 *
 * This module is pure TypeScript: no React, no UI components.
 */

export const FIELD_IDS = [
  "insuranceProduct",
  "creditProduct",
  "loanProduct",
  "medicalPlanType",
  "dateOfBirth",
  "children",
  "childAges",
  "adults",
  "creditableCoverYears",
  "monthlyIncome",
  "chronicSpend",
  "province",
  "selfEmployed",
  "sumInsured",
  "loanAmount",
  "loanTerm",
  "cardBalance",
  "cardPayment",
  "cardLimit",
] as const;

export type FieldId = (typeof FIELD_IDS)[number];

/** Raw value a control can hand to `validateStep`. */
export type IntakeValue = string | number | boolean | number[] | null | undefined;

export interface IntakeAnswers {
  dateOfBirth?: string;
  /** Whole-number age when the person chose age over date of birth. */
  ageYears?: number;
  insuranceProduct?: string;
  creditProduct?: string;
  loanProduct?: string;
  medicalPlanType?: string;
  children?: number;
  childAges?: number[];
  adults?: number;
  creditableCoverYears?: number;
  monthlyIncome?: number;
  chronicSpend?: number;
  province?: string;
  selfEmployed?: boolean;
  sumInsured?: number;
  loanAmount?: number;
  loanTerm?: number;
  cardBalance?: number;
  cardPayment?: number;
  cardLimit?: number;
}

export type IntakeErrorCode = "required" | "invalid" | "too_young" | "future" | "out_of_range";

export interface IntakeError {
  fieldId: FieldId;
  code: IntakeErrorCode;
  message: string;
}

export type ControlKind = "date" | "stepper" | "money" | "select" | "toggle" | "ages";

export type ToolName =
  | "searchMedicalPlans"
  | "searchInsuranceQuotes"
  | "calculateCreditOptions"
  | "calculateCreditCardOptions"
  | "searchCreditCards"
  | "calculateHomeLoanOptions"
  | "simulateOutOfPocket"
  | "planMedicalYear"
  | "planHousehold";

/** How one answer becomes one tool input. */
export interface ToolMapping {
  input: string;
  tools: readonly ToolName[];
  /** How the raw answer is turned into the input, when it is not a direct copy. */
  note?: string;
}

export interface FieldDefinition {
  id: FieldId;
  label: string;
  question: string;
  helper: string;
  control: ControlKind;
  /** Select options, when `control` is "select". Strings or {value,label} pairs. */
  options?: readonly (string | { value: string; label: string })[];
  /** Short placeholder for text-like controls: an example, not a limit. */
  placeholder?: string;
  /** The priced range a money answer accepts, shown while the field is empty. */
  range?: { min: number; max: number };
  required: boolean;
  /** Profile field this answer is stored in, when it belongs in the profile. */
  profileKey: keyof Profile | null;
  /** Tool inputs this answer can feed. Empty means caveat or note only. */
  toolMappings: readonly ToolMapping[];
  /** Validates one answer. Some fields need the other answers, such as the counts. */
  validate: (value: IntakeValue, answers?: IntakeAnswers) => IntakeError | null;
}

/* -------------------------------------------------------------------------- */
/* Dates and ages                                                              */
/* -------------------------------------------------------------------------- */

/** Youngest and oldest date of birth the engines will price. */
export const MIN_AGE = 18;
export const MAX_AGE = 100;

/** Parses a real `yyyy-mm-dd` date in local time; null when the day does not exist. */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/** `1990-05-12` -> `12 May 1990`, or the raw text when it is not a real date. */
const longDate = new Intl.DateTimeFormat("en-ZA", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatIsoDateLong(value: string): string {
  const date = parseIsoDate(value);
  if (!date) return value;
  return longDate.format(date);
}

function toDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const dateOnly = parseIsoDate(value);
  if (dateOnly) return dateOnly;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Whole years between a date of birth and today, counting a birthday only once
 * its month and day have passed. Accepts `yyyy-mm-dd` strings or Date objects.
 * Throws a RangeError when either date is invalid.
 */
export function ageFromDateOfBirth(dob: string | Date, today: string | Date = new Date()): number {
  const birth = toDate(dob);
  const now = toDate(today);
  if (!birth || !now) throw new RangeError("ageFromDateOfBirth needs valid dates");

  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

/* -------------------------------------------------------------------------- */
/* Value coercion                                                              */
/* -------------------------------------------------------------------------- */

function isEmpty(value: IntakeValue): boolean {
  return (
    value === undefined || value === null || (typeof value === "string" && value.trim() === "")
  );
}

function toNumber(value: IntakeValue): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^\d.-]/g, "");
  if (cleaned === "" || cleaned === "-" || cleaned === ".") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function toBoolean(value: IntakeValue): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "yes") return true;
    if (normalized === "false" || normalized === "no") return false;
  }
  return null;
}

function toText(value: IntakeValue): string {
  return typeof value === "string" ? value.trim() : "";
}

function fail(fieldId: FieldId, code: IntakeErrorCode, message: string): IntakeError {
  return { fieldId, code, message };
}

function validateNumberRange(
  fieldId: FieldId,
  value: IntakeValue,
  range: { min: number; max: number; integer?: boolean; label: string },
): IntakeError | null {
  if (isEmpty(value)) return null;
  const number = toNumber(value);
  if (number === null) return fail(fieldId, "invalid", `Enter ${range.label} as a number.`);
  if (range.integer && !Number.isInteger(number)) {
    return fail(fieldId, "invalid", `Enter ${range.label} as a whole number.`);
  }
  if (number < range.min || number > range.max) {
    return fail(
      fieldId,
      "out_of_range",
      `${range.label} must be between ${range.min.toLocaleString("en-ZA")} and ${range.max.toLocaleString("en-ZA")}.`,
    );
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Field validators                                                            */
/* -------------------------------------------------------------------------- */

function validateAgeYears(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return null;
  const number = toNumber(value);
  if (number === null || !Number.isInteger(number)) {
    return fail("dateOfBirth", "invalid", "Enter your age as a whole number.");
  }
  if (number < MIN_AGE) return fail("dateOfBirth", "too_young", `You must be at least ${MIN_AGE}.`);
  if (number > MAX_AGE)
    return fail("dateOfBirth", "out_of_range", `Age must be ${MAX_AGE} or less.`);
  return null;
}

function validateDateOfBirth(value: IntakeValue, answers: IntakeAnswers = {}): IntakeError | null {
  if (isEmpty(value)) {
    // An age-only answer is accepted in place of a date of birth; the review
    // row says so plainly so no exact date is ever implied.
    if (!isEmpty(answers.ageYears)) return validateAgeYears(answers.ageYears);
    return fail("dateOfBirth", "required", "Enter your date of birth or switch to age.");
  }
  const text = toText(value);
  const date = parseIsoDate(text);
  if (!date) return fail("dateOfBirth", "invalid", "Enter a real date.");

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date > today) return fail("dateOfBirth", "future", "Date of birth cannot be in the future.");

  const age = ageFromDateOfBirth(date, today);
  if (age < MIN_AGE) return fail("dateOfBirth", "too_young", `You must be at least ${MIN_AGE}.`);
  // The medical and insurance schemas cap age at MAX_AGE.
  if (age > MAX_AGE) return fail("dateOfBirth", "out_of_range", `Age must be ${MAX_AGE} or less.`);
  return null;
}

function validateChildren(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("children", "required", "Choose how many children you cover.");
  const number = toNumber(value);
  if (number === null || !Number.isInteger(number)) {
    return fail("children", "invalid", "Enter the number of children as a whole number.");
  }
  if (number < 0 || number > 10) {
    return fail("children", "out_of_range", "Children must be between 0 and 10.");
  }
  return null;
}

function validateAdults(value: IntakeValue): IntakeError | null {
  if (isEmpty(value))
    return fail("adults", "required", "Choose how many adults are on the policy.");
  const number = toNumber(value);
  if (number === null || !Number.isInteger(number)) {
    return fail("adults", "invalid", "Enter the number of adults as a whole number.");
  }
  if (number < 1 || number > 6) {
    return fail("adults", "out_of_range", "Adults must be between 1 and 6.");
  }
  return null;
}

function validateChildAges(value: IntakeValue, answers: IntakeAnswers = {}): IntakeError | null {
  if (isEmpty(value)) return null;
  if (!Array.isArray(value)) return fail("childAges", "invalid", "Enter child ages as a list.");
  const children = toNumber(answers.children ?? 0) ?? 0;
  // Ages past the current child count are stale leftovers from a larger household the
  // person already corrected; the first `children` entries are the ones on screen.
  const listed = value.slice(0, children);
  if (listed.length !== children) {
    return fail("childAges", "invalid", `Enter ${children} child age${children === 1 ? "" : "s"}.`);
  }
  for (const [index, raw] of listed.entries()) {
    const age = toNumber(raw as IntakeValue);
    if (age === null || !Number.isInteger(age)) {
      return fail("childAges", "invalid", `Enter child ${index + 1} age as a whole number.`);
    }
    if (age < 0 || age > 30) {
      return fail("childAges", "out_of_range", `Child ${index + 1} age must be between 0 and 30.`);
    }
  }
  return null;
}

function validateCreditableCoverYears(value: IntakeValue): IntakeError | null {
  return validateNumberRange("creditableCoverYears", value, {
    min: 0,
    max: 60,
    integer: true,
    label: "Years of scheme cover",
  });
}

function validateMonthlyIncome(value: IntakeValue): IntakeError | null {
  return validateNumberRange("monthlyIncome", value, {
    min: 0,
    max: 1_000_000,
    label: "Monthly income",
  });
}

function validateChronicSpend(value: IntakeValue): IntakeError | null {
  return validateNumberRange("chronicSpend", value, {
    min: 0,
    max: 100_000,
    label: "Chronic medication spend",
  });
}

function validateProvince(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return null;
  const province = toText(value);
  if (!PROVINCES.includes(province)) {
    return fail("province", "invalid", "Choose one of the listed provinces.");
  }
  return null;
}

function validateSelfEmployed(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return null;
  if (toBoolean(value) === null) return fail("selfEmployed", "invalid", "Choose yes or no.");
  return null;
}

function validateSumInsured(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("sumInsured", "required", "Enter the amount of cover you need.");
  return validateNumberRange("sumInsured", value, {
    min: 1_000,
    max: 100_000_000,
    label: "Sum insured",
  });
}

function validateLoanAmount(value: IntakeValue, answers?: IntakeAnswers): IntakeError | null {
  if (isEmpty(value)) return fail("loanAmount", "required", "Enter the amount you want to borrow.");
  return validateNumberRange("loanAmount", value, {
    min: 1_000,
    max:
      (answers?.creditProduct ?? answers?.loanProduct) === "personal"
        ? personalLoanLimitZar
        : 12_000_000,
    label: "Loan amount",
  });
}

function validateLoanTerm(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("loanTerm", "required", "Choose a repayment term.");
  return validateNumberRange("loanTerm", value, {
    min: 6,
    max: 360,
    integer: true,
    label: "Loan term in months",
  });
}

function validateCardBalance(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("cardBalance", "required", "Enter the balance on your card.");
  return validateNumberRange("cardBalance", value, {
    min: 100,
    max: 1_000_000,
    label: "Card balance",
  });
}

function validateCardLimit(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("cardLimit", "required", "Enter the credit limit you need.");
  return validateNumberRange("cardLimit", value, {
    min: 100,
    max: 1_000_000,
    label: "Card limit",
  });
}

function validateCardPayment(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("cardPayment", "required", "Enter what you can pay each month.");
  return validateNumberRange("cardPayment", value, {
    min: 100,
    max: 1_000_000,
    label: "Monthly card payment",
  });
}

const INSURANCE_PRODUCT_LABELS: Record<string, string> = {
  car: "Car",
  building: "Home building",
  contents: "Home contents",
  life: "Life",
  phone: "Phone or gadget",
};

export const INSURANCE_PRODUCT_OPTIONS = INSURANCE_PRODUCTS.map((id) => ({
  value: id,
  label: INSURANCE_PRODUCT_LABELS[id] ?? id,
}));

const loanOptions = [
  { value: "personal", label: "Personal loan", terms: "borrow cash unsecured" },
  { value: "home", label: "Home loan", terms: "mortgage bond house property" },
];

export const comparisonChoices = {
  loanProduct: loanOptions,
  creditProduct: [
    ...loanOptions,
    { value: "limit", label: "Credit card by limit", terms: "new card compare fees" },
    {
      value: "payoff",
      label: "Pay off a credit card",
      terms: "payoff debt outstanding balance repay settle",
    },
  ],
  medicalPlanType: [
    { value: "all", label: "Compare all plans", terms: "any unsure not sure everything all plans" },
    { value: "hospital", label: "Hospital-only plans", terms: "hospital only admission" },
    { value: "saver", label: "Saver plans", terms: "medical savings day to day day-to-day" },
  ],
};
export type ComparisonField = keyof typeof comparisonChoices;
export function isComparisonField(id: FieldId): id is ComparisonField {
  return Object.hasOwn(comparisonChoices, id);
}
export type PickerField = ComparisonField | "insuranceProduct";
export function isPickerField(id: FieldId): id is PickerField {
  return id === "insuranceProduct" || isComparisonField(id);
}
export function choiceLabel(id: FieldId, value: IntakeValue) {
  const options =
    id === "insuranceProduct"
      ? INSURANCE_PRODUCT_OPTIONS
      : isComparisonField(id)
        ? comparisonChoices[id]
        : [];
  return options.find((item) => item.value === value)?.label;
}

function comparisonField(
  id: ComparisonField,
  label: string,
  question: string,
  placeholder: string,
): FieldDefinition {
  return {
    id,
    label,
    question,
    placeholder,
    control: "select",
    required: true,
    helper: "Choose an option to continue.",
    options: comparisonChoices[id],
    profileKey: null,
    toolMappings: [],
    validate: (value) =>
      choiceLabel(id, value) ? null : fail(id, "required", "Choose an option to continue."),
  };
}

function validateInsuranceProduct(value: IntakeValue): IntakeError | null {
  if (typeof value !== "string" || !INSURANCE_PRODUCTS.includes(value as never)) {
    return fail("insuranceProduct", "required", "Choose a type of insurance.");
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Registry                                                                    */
/* -------------------------------------------------------------------------- */

export const FIELDS: Record<FieldId, FieldDefinition> = {
  dateOfBirth: {
    id: "dateOfBirth",
    label: "Date of birth",
    question: "When were you born?",
    helper: "Open the calendar or type it. You can enter your age instead.",
    control: "date",
    required: true,
    profileKey: "dateOfBirth",
    toolMappings: [
      {
        input: "ageYears",
        tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold", "searchInsuranceQuotes"],
        note: "ageFromDateOfBirth",
      },
    ],
    validate: validateDateOfBirth,
  },
  children: {
    id: "children",
    label: "Children",
    question: "How many children are on your cover?",
    helper: "Count only the children you want covered.",
    control: "stepper",
    required: true,
    profileKey: "children",
    toolMappings: [
      { input: "children", tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"] },
    ],
    validate: validateChildren,
  },
  adults: {
    id: "adults",
    label: "Adults",
    question: "How many adults are on the policy?",
    helper: "Everyone on the policy, including you.",
    control: "stepper",
    required: true,
    profileKey: "adults",
    toolMappings: [
      { input: "adults", tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"] },
    ],
    validate: validateAdults,
  },
  childAges: {
    id: "childAges",
    label: "Child ages",
    question: "How old are the children on your cover?",
    helper: "One age per child. A dependant at or over the scheme's child age pays the adult rate.",
    control: "ages",
    required: false,
    profileKey: null,
    toolMappings: [
      { input: "childAges", tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"] },
    ],
    validate: validateChildAges,
  },
  creditableCoverYears: {
    id: "creditableCoverYears",
    label: "Years of scheme cover",
    question: "How many years have you had medical scheme cover?",
    helper: "Cover before age 21 does not count. This only estimates a late-joiner penalty.",
    control: "stepper",
    required: false,
    profileKey: null,
    toolMappings: [
      {
        input: "creditableCoverYears",
        tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"],
      },
    ],
    validate: validateCreditableCoverYears,
  },
  monthlyIncome: {
    id: "monthlyIncome",
    label: "Monthly income",
    question: "What comes in each month?",
    helper: "Sets a budget ceiling, never a premium.",
    control: "money",
    placeholder: "25 000",
    range: { min: 0, max: 1_000_000 },
    required: false,
    profileKey: "monthlyIncomeZar",
    toolMappings: [
      {
        input: "maxMonthlyBudgetZar",
        tools: ["searchMedicalPlans", "searchInsuranceQuotes", "planMedicalYear"],
        note: "suggestedMonthlyBudgetZar",
      },
      {
        input: "monthlyBudgetZar",
        tools: ["calculateCreditOptions", "planHousehold"],
        note: "suggestedMonthlyBudgetZar",
      },
    ],
    validate: validateMonthlyIncome,
  },
  chronicSpend: {
    id: "chronicSpend",
    label: "Chronic medication",
    question: "What do you spend on chronic medication each month?",
    helper: "For the annual shortfall, not the premium.",
    control: "money",
    placeholder: "800",
    range: { min: 0, max: 100_000 },
    required: false,
    profileKey: "chronicMonthlyZar",
    toolMappings: [{ input: "chronicMonthlyZar", tools: ["planMedicalYear", "planHousehold"] }],
    validate: validateChronicSpend,
  },
  province: {
    id: "province",
    label: "Province",
    question: "Where do you live?",
    helper: "Network note only. It does not change the rate.",
    control: "select",
    options: PROVINCES,
    placeholder: "Choose your province",
    required: false,
    profileKey: "location",
    toolMappings: [],
    validate: validateProvince,
  },
  selfEmployed: {
    id: "selfEmployed",
    label: "Self-employed",
    question: "Are you self-employed?",
    helper: "Lenders assess it differently. No premium change.",
    control: "toggle",
    required: false,
    profileKey: "selfEmployed",
    toolMappings: [],
    validate: validateSelfEmployed,
  },
  creditProduct: comparisonField(
    "creditProduct",
    "Type of credit",
    "What kind of credit do you need?",
    "Search credit options",
  ),
  loanProduct: comparisonField(
    "loanProduct",
    "Type of loan",
    "What kind of loan do you need?",
    "Search loan types",
  ),
  medicalPlanType: comparisonField(
    "medicalPlanType",
    "Medical aid plans",
    "Which medical aid plans should we compare?",
    "Search plan types",
  ),
  insuranceProduct: {
    id: "insuranceProduct",
    label: "Type of insurance",
    question: "What kind of insurance do you need?",
    helper: "Choose from the cover we can compare.",
    control: "select",
    options: INSURANCE_PRODUCT_OPTIONS,
    placeholder: "Search insurance types",
    required: true,
    profileKey: null,
    toolMappings: [{ input: "product", tools: ["searchInsuranceQuotes"] }],
    validate: validateInsuranceProduct,
  },
  sumInsured: {
    id: "sumInsured",
    label: "Sum insured",
    question: "How much cover do you need?",
    helper: "The value of what you are covering.",
    control: "money",
    placeholder: "350 000",
    range: { min: 1_000, max: 100_000_000 },
    required: true,
    profileKey: null,
    toolMappings: [{ input: "sumInsuredZar", tools: ["searchInsuranceQuotes", "planHousehold"] }],
    validate: validateSumInsured,
  },
  loanAmount: {
    id: "loanAmount",
    label: "Loan amount",
    question: "How much do you want to borrow?",
    helper: "The amount for this loan or bond.",
    control: "money",
    placeholder: "150 000",
    range: { min: 1_000, max: 12_000_000 },
    required: true,
    profileKey: null,
    toolMappings: [
      {
        input: "principalZar",
        tools: ["calculateCreditOptions", "calculateHomeLoanOptions", "planHousehold"],
      },
    ],
    validate: validateLoanAmount,
  },
  loanTerm: {
    id: "loanTerm",
    label: "Loan term",
    question: "How long do you need to repay it?",
    helper: "Choose a term or enter your own.",
    control: "stepper",
    required: true,
    profileKey: null,
    toolMappings: [
      {
        input: "termMonths",
        tools: ["calculateCreditOptions", "calculateHomeLoanOptions", "planHousehold"],
      },
    ],
    validate: validateLoanTerm,
  },
  cardBalance: {
    id: "cardBalance",
    label: "Card balance",
    question: "What balance do you want to settle?",
    helper: "The amount owing on the card today.",
    control: "money",
    placeholder: "12 000",
    range: { min: 100, max: 1_000_000 },
    required: true,
    profileKey: null,
    toolMappings: [{ input: "balanceZar", tools: ["calculateCreditCardOptions"] }],
    validate: validateCardBalance,
  },
  cardPayment: {
    id: "cardPayment",
    label: "Monthly card payment",
    question: "What can you pay each month?",
    helper:
      "The same amount every month until the balance settles. This is what you can afford each month, not the minimum.",
    control: "money",
    placeholder: "1 500",
    range: { min: 100, max: 1_000_000 },
    required: true,
    profileKey: null,
    toolMappings: [{ input: "monthlyPaymentZar", tools: ["calculateCreditCardOptions"] }],
    validate: validateCardPayment,
  },
  cardLimit: {
    id: "cardLimit",
    label: "Card limit",
    question: "How much do you want on the card?",
    helper:
      "The credit limit you are asking for. The limit offered still depends on an assessment.",
    control: "money",
    placeholder: "20 000",
    range: { min: 100, max: 1_000_000 },
    required: true,
    profileKey: null,
    toolMappings: [{ input: "desiredLimitZar", tools: ["searchCreditCards"] }],
    validate: validateCardLimit,
  },
};

/** Validates one answer. Returns a typed error, or null when the value is valid. */
export function validateStep(
  id: FieldId,
  value: IntakeValue,
  answers: IntakeAnswers = {},
): IntakeError | null {
  return FIELDS[id].validate(value, answers);
}

function isPositiveNumber(value: IntakeValue): boolean {
  const number = toNumber(value);
  return number !== null && number > 0;
}

/**
 * A dependent follow-up listed in `fields` can still be irrelevant once its
 * count is answered: no loan term once the loan amount is cleared. The count
 * only hides the step when the card can see it, either as a field or as an
 * answer, so a standalone loanTerm step still asks.
 */
function dependentStepHidden(
  id: FieldId,
  fields: readonly FieldId[],
  answers: IntakeAnswers,
): boolean {
  if (
    id === "dateOfBirth" &&
    answers.insuranceProduct === "phone" &&
    fields.includes("insuranceProduct")
  )
    return true;
  if (id === "childAges") {
    if (answers.children !== undefined) return (toNumber(answers.children) ?? 0) <= 0;
    return fields.includes("children");
  }
  if (id === "loanTerm") {
    if (answers.loanAmount !== undefined) return !isPositiveNumber(answers.loanAmount);
    return fields.includes("loanAmount");
  }
  return false;
}

/**
 * Base steps plus dependent follow-ups, derived locally and deterministically.
 * A loan amount adds its term step. A dependent step the model listed
 * explicitly is hidden again when its count says it cannot apply. Ids are never
 * repeated.
 */
export function deriveSteps(fields: readonly FieldId[], answers: IntakeAnswers): FieldId[] {
  const steps: FieldId[] = [];
  const seen = new Set<FieldId>();
  const push = (id: FieldId) => {
    if (seen.has(id)) return;
    seen.add(id);
    steps.push(id);
  };

  for (const id of fields) {
    if (dependentStepHidden(id, fields, answers)) continue;
    push(id);
    if (id === "creditProduct" || id === "loanProduct") {
      const product = answers[id];
      if (product === "personal" || product === "home") {
        push("loanAmount");
        push("loanTerm");
      } else if (id === "creditProduct" && product === "limit") push("cardLimit");
      else if (id === "creditProduct" && product === "payoff") {
        push("cardBalance");
        push("cardPayment");
      }
    }
    if (id === "children" && (toNumber(answers.children) ?? 0) > 0) push("childAges");
    if (id === "loanAmount" && isPositiveNumber(answers.loanAmount)) push("loanTerm");
  }

  return steps;
}

/* -------------------------------------------------------------------------- */
/* Composed message                                                            */
/* -------------------------------------------------------------------------- */

/** Share of income used as a starting budget ceiling. It is a suggestion, not a premium. */
export const SUGGESTED_BUDGET_SHARE = 0.3;

/** A conservative monthly budget ceiling from income, rounded to the nearest R100. */
export function suggestedMonthlyBudgetZar(monthlyIncomeZar: number): number {
  if (!Number.isFinite(monthlyIncomeZar) || monthlyIncomeZar <= 0) return 0;
  return Math.round((monthlyIncomeZar * SUGGESTED_BUDGET_SHARE) / 100) * 100;
}

/**
 * A compact summary the assistant can read, using the same names as the tool
 * inputs. Income is labelled as a budget ceiling, never a premium.
 */
export function composeDetailsMessage(answers: IntakeAnswers): string {
  const lines: string[] = [];

  // Use registry labels only. The explicit product takes precedence over
  // the broad question when routing this submission and later corrections.
  for (const id of ["creditProduct", "loanProduct", "medicalPlanType"] as const) {
    const selected = choiceLabel(id, answers[id]);
    if (!selected) continue;
    const scope = id === "medicalPlanType" ? "Medical aid - " : "";
    lines.push(`- comparison: ${scope}${selected}`);
  }

  if (!isEmpty(answers.dateOfBirth)) {
    const age = ageFromDateOfBirth(answers.dateOfBirth as string);
    lines.push(`- ageYears: ${age} (date of birth ${answers.dateOfBirth})`);
  } else if (!isEmpty(answers.ageYears)) {
    lines.push(`- ageYears: ${answers.ageYears} (age given, no date of birth)`);
  }

  if (!isEmpty(answers.children)) {
    lines.push(`- children: ${answers.children}`);
  }

  if (Array.isArray(answers.childAges) && answers.childAges.length > 0) {
    lines.push(`- childAges: ${answers.childAges.join(", ")}`);
  }

  if (!isEmpty(answers.adults)) {
    lines.push(`- adults: ${answers.adults}`);
  }

  if (!isEmpty(answers.creditableCoverYears)) {
    lines.push(`- creditableCoverYears: ${answers.creditableCoverYears}`);
  }

  if (isPositiveNumber(answers.monthlyIncome)) {
    const income = answers.monthlyIncome as number;
    lines.push(
      `- monthlyIncomeZar: ${formatZar(income)} -> maxMonthlyBudgetZar: ${formatZar(
        suggestedMonthlyBudgetZar(income),
      )} (budget ceiling only, never a premium)`,
    );
  }

  if (isPositiveNumber(answers.chronicSpend)) {
    lines.push(`- chronicMonthlyZar: ${formatZar(answers.chronicSpend as number)}`);
  }

  if (!isEmpty(answers.province)) {
    lines.push(`- province: ${answers.province} (network note only, no rate change)`);
  }

  if (typeof answers.selfEmployed === "boolean") {
    lines.push(
      `- selfEmployed: ${answers.selfEmployed ? "yes" : "no"} (affordability caveat only)`,
    );
  }

  if (!isEmpty(answers.insuranceProduct)) {
    lines.push(`- product: ${answers.insuranceProduct}`);
  }

  if (isPositiveNumber(answers.sumInsured)) {
    lines.push(`- sumInsuredZar: ${formatZar(answers.sumInsured as number)}`);
  }

  if (isPositiveNumber(answers.loanAmount)) {
    lines.push(`- principalZar: ${formatZar(answers.loanAmount as number)}`);
  }

  if (isPositiveNumber(answers.loanTerm)) {
    lines.push(`- termMonths: ${answers.loanTerm}`);
  }

  if (isPositiveNumber(answers.cardBalance)) {
    lines.push(`- balanceZar: ${formatZar(answers.cardBalance as number)}`);
  }

  if (isPositiveNumber(answers.cardPayment)) {
    lines.push(`- monthlyPaymentZar: ${formatZar(answers.cardPayment as number)}`);
  }

  if (isPositiveNumber(answers.cardLimit)) {
    lines.push(`- desiredLimitZar: ${formatZar(answers.cardLimit as number)}`);
  }

  if (lines.length === 0) return "No details collected yet.";

  return [
    "Details from the intake card:",
    ...lines,
    "Use these values when calling the tools. Income is a budget ceiling, not a premium.",
  ].join("\n");
}

/** One intake line as a person would say it, keyed by the tool input name. */
function detailPhrase(key: string, rawValue: string): string | null {
  const value = rawValue.split(" (")[0].trim();
  const count = Number(value);
  switch (key) {
    case "ageYears": {
      const age = /^(\d+)/.exec(value)?.[1];
      return age ? `Age ${age}` : null;
    }
    case "children":
      return Number.isFinite(count) ? (count === 1 ? "1 child" : `${count} children`) : null;
    case "adults":
      return Number.isFinite(count) ? (count === 1 ? "1 adult" : `${count} adults`) : null;
    case "childAges":
      return value ? `Children’s ages ${value}` : null;
    case "monthlyIncomeZar": {
      const amount = /R[\d\s]+/.exec(value)?.[0].trim();
      return amount ? `Income ${amount} a month` : null;
    }
    case "chronicMonthlyZar":
      return value ? `Chronic medication ${value} a month` : null;
    case "province":
      return value ? `Province ${value}` : null;
    case "selfEmployed":
      return /^yes\b/i.test(value) ? "Self-employed" : "Not self-employed";
    case "sumInsuredZar":
      return value ? `Cover ${value}` : null;
    case "principalZar":
      return value ? `Loan ${value}` : null;
    case "termMonths":
      return value ? `${value} month term` : null;
    case "balanceZar":
      return value ? `Card balance ${value}` : null;
    case "monthlyPaymentZar":
      return value ? `Card payment ${value} a month` : null;
    case "desiredLimitZar":
      return value ? `Card limit ${value}` : null;
    default:
      return value || null;
  }
}

/**
 * What a sent message should look like in the transcript. The wire format
 * carries machine text — the composed intake lines with tool input names, and
 * the appended Profile line — so the person never reads instructions meant
 * for the model. The server payload is unchanged; only the rendering parses
 * it back into the words the person actually said or shared.
 */
export function userFacingText(text: string): string {
  const withoutProfile = text.replace(/\n\nProfile: [\s\S]*$/, "").trim();

  if (!withoutProfile.startsWith("Details from the intake card:")) {
    return withoutProfile;
  }

  const phrases: string[] = [];
  const hasSelection = withoutProfile.includes("- comparison: ");
  for (const line of withoutProfile.split("\n")) {
    const match = /^-\s+([A-Za-z]+):\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    if (match[1] === "comparison") {
      phrases.unshift(match[2].replace(/^Medical aid - /, ""));
      continue;
    }
    if (hasSelection && match[1] === "principalZar") {
      phrases.push(match[2]);
      continue;
    }
    const phrase = detailPhrase(match[1], match[2]);
    if (!phrase) continue;
    if (match[1] === "adults") phrases.unshift(phrase);
    else phrases.push(phrase);
  }

  return phrases.length > 0 ? phrases.join(" · ") : "Details shared for this comparison";
}

/* -------------------------------------------------------------------------- */
/* Stated details: values the person already gave                             */
/* -------------------------------------------------------------------------- */

const COUNT_WORDS_INT: Record<string, number> = {
  no: 0,
  none: 0,
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  // Afrikaans count words, for prompts written in Afrikaans.
  geen: 0,
  een: 1,
  twee: 2,
  drie: 3,
  vier: 4,
  vyf: 5,
  ses: 6,
  sewe: 7,
  agt: 8,
  nege: 9,
  tien: 10,
  // isiZulu, isiXhosa and Sesotho citation forms: these read counts stated
  // before a noun ("2 izingane", code-switched prompts). The agreeing
  // post-noun forms ("izingane ezimbili") are not read; those prompts ask.
  kunye: 1,
  kubili: 2,
  kuthathu: 3,
  kune: 4,
  kuhlanu: 5,
  kuyisithupha: 6,
  kuyisikhombisa: 7,
  kuyisishiyagalombili: 8,
  kuyisishiyagalolunye: 9,
  ishumi: 10,
  inye: 1,
  zimbini: 2,
  zintathu: 3,
  zine: 4,
  zintlanu: 5,
  zintandathu: 6,
  zisixhenxe: 7,
  zisibhozo: 8,
  zisithoba: 9,
  zilishumi: 10,
  ngwe: 1,
  pedi: 2,
  thathu: 3,
  nne: 4,
  hlano: 5,
  tsheletseng: 6,
  supileng: 7,
  robileng: 8,
  robong: 9,
  leshumi: 10,
  // Xitsonga, Tshivenda, Sepedi and Setswana citation forms (1-6 where the
  // form is well attested; ambiguous ones like Sepedi "tee" are left out so
  // an English word is never read as a count).
  yinwe: 1,
  mbiri: 2,
  nharhu: 3,
  mune: 4,
  ntlhanu: 5,
  ntsevu: 6,
  nthihi: 1,
  mbili: 2,
  raru: 3,
  thanu: 5,
  thataro: 3,
  thano: 5,
  // Verified against reference numeral lists (Tsonga, Sepedi).
  nwe: 1,
  mbirhi: 2,
  nkombo: 7,
  nhungu: 8,
  nkaye: 9,
  khume: 10,
  tharo: 3,
  tshela: 6,
  supa: 7,
  seswai: 8,
  senyane: 9,
  lesome: 10,
  thatsheletseng: 6,
};

const NUMBER_WORD_INT =
  /\b(\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten|geen|een|twee|drie|vier|vyf|ses|sewe|agt|nege|tien|kunye|kubili|kuthathu|kune|kuhlanu|kuyisithupha|kuyisikhombisa|kuyisishiyagalombili|kuyisishiyagalolunye|ishumi|inye|zimbini|zintathu|zine|zintlanu|zintandathu|zisixhenxe|zisibhozo|zisithoba|zilishumi|ngwe|pedi|thathu|nne|hlano|tsheletseng|supileng|robileng|robong|leshumi|yinwe|mbiri|nharhu|mune|ntlhanu|ntsevu|nthihi|mbili|raru|thanu|thataro|thano|nwe|mbirhi|nkombo|nhungu|nkaye|khume|tharo|tshela|supa|seswai|senyane|lesome|thatsheletseng)\b/gi;

function wordToCountInt(raw: string): number | null {
  const word = raw.toLowerCase();
  if (word in COUNT_WORDS_INT) return COUNT_WORDS_INT[word];
  const value = Number(word);
  return Number.isFinite(value) ? value : null;
}

const COUNT_TOKEN_INT = String.raw`\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten|geen|een|twee|drie|vier|vyf|ses|sewe|agt|nege|tien|kunye|kubili|kuthathu|kune|kuhlanu|kuyisithupha|kuyisikhombisa|kuyisishiyagalombili|kuyisishiyagalolunye|ishumi|inye|zimbini|zintathu|zine|zintlanu|zintandathu|zisixhenxe|zisibhozo|zisithoba|zilishumi|ngwe|pedi|thathu|nne|hlano|tsheletseng|supileng|robileng|robong|leshumi|yinwe|mbiri|nharhu|mune|ntlhanu|ntsevu|nthihi|mbili|raru|thanu|thataro|thano|nwe|mbirhi|nkombo|nhungu|nkaye|khume|tharo|tshela|supa|seswai|senyane|lesome|thatsheletseng`;

/**
 * A count immediately after a noun: "children: 2", "children: none", "adults 2".
 * Only the first token after the noun counts, so "adults and 2 children" never
 * lends the children their number to the adults. A token followed by a list
 * ("children 7 and 9") is an age list, not a count, and reads as no value.
 */
function countAfterNoun(text: string, matchEnd: number): number | null {
  const after = text.slice(matchEnd, matchEnd + 24);
  const hit = new RegExp(String.raw`^\s*[:=-]?\s*(${COUNT_TOKEN_INT})\b`, "i").exec(after);
  if (!hit) return null;
  const rest = after.slice(hit[0].length);
  if (new RegExp(String.raw`^\s*(?:,|and|&|;|en)\s*(?:${COUNT_TOKEN_INT})\b`, "i").test(rest)) {
    return null;
  }
  return wordToCountInt(hit[1]);
}

/**
 * Whether the words before a noun make its count unusable: a range ("2-3
 * children", "between 2 and 3 children"), a hedge ("about 2 children"), or a
 * negation ("not 2 children"). Such a mention states no exact count, so the
 * field stays unstated and is asked rather than guessed from its neighbour.
 */
function isUnusableCountPrefix(before: string): boolean {
  const trimmed = before.replace(/\s+$/, "");
  const token = String.raw`(?:\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten)`;
  return (
    new RegExp(String.raw`${token}\s*[-–—]\s*${token}$`, "i").test(trimmed) ||
    new RegExp(String.raw`\bbetween\s+${token}\s+and\s+${token}$`, "i").test(trimmed) ||
    new RegExp(String.raw`${token}\s+(?:or|to)\s+${token}$`, "i").test(trimmed) ||
    new RegExp(
      String.raw`(?:about|around|approximately|approx\.?|roughly|nearly|almost)\s+${token}$`,
      "i",
    ).test(trimmed) ||
    new RegExp(String.raw`(?:\bnot|n't)\s+${token}$`, "i").test(trimmed) ||
    // "family of four, children aged…" — the four is the household total the
    // family inference reads, never the child count the noun is lending it to.
    new RegExp(
      String.raw`\b(?:family|household)\s+of\s+${token}(?:\s+(?:people|persons|members))?,?$`,
      "i",
    ).test(trimmed) ||
    // "a third child" — an ordinal names a position, not a count.
    /\b(?:second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s*$/i.test(trimmed) ||
    /\d+(?:st|nd|rd|th)\s*$/i.test(trimmed)
  );
}

interface MentionOptions {
  /** A dependant noun right after "adult" counts adults, never children. */
  skipAdultDependants?: boolean;
  /** "2 adult dependants" counts dependants, not the policy's adult total. */
  skipDependantsAfter?: boolean;
  /** Agreeing numeral words that follow the noun: "izingane ezimbili" (2). */
  postNounCounts?: Record<string, Record<string, number>>;
}

/** Class-2 agreeing numerals shared by abantwana (children) and abantu/abadala (adults) in Nguni languages. */
const NGUNI_CLASS2_COUNTS_INT: Record<string, number> = {
  // isiXhosa forms
  ababini: 2,
  abathandathu: 6,
  abasixhenxe: 7,
  abasibhozo: 8,
  abasithoba: 9,
  abilishumi: 10,
  // isiZulu forms (shared roots for 3-5 above)
  ababili: 2,
  abayisithupha: 6,
  abayisikhombisa: 7,
  abayisishiyagalombili: 8,
  abayisishiyagalolunye: 9,
  abayishumi: 10,
  abathathu: 3,
  abane: 4,
  abahlanu: 5,
};

/** Post-noun agreeing counts: noun -> numeral word -> count. */
const POSTNOUN_CHILD_COUNTS_INT: Record<string, Record<string, number>> = {
  izingane: {
    ezimbili: 2,
    ezintathu: 3,
    ezine: 4,
    ezinhlanu: 5,
    eziyisithupha: 6,
    eziyisikhombisa: 7,
    eziyisishiyagalombili: 8,
    eziyisishiyagalolunye: 9,
    eziyishumi: 10,
  },
  abantwana: NGUNI_CLASS2_COUNTS_INT,
  bana: {
    babedi: 2,
    bararo: 3,
    bane: 4,
    bahlanu: 5,
    batsheletseng: 6,
    basupileng: 7,
    barobileng: 8,
    barobong: 9,
    baleshumi: 10,
    // Sepedi and Setswana concords for the same noun.
    batharo: 3,
    bathataro: 3,
    bahlano: 5,
    bathano: 5,
    batshela: 6,
  },
  // Xitsonga and Tshivenda agreements (2, and Tsonga 3); other counts ask.
  vana: { vambiri: 2, vambirhi: 2, vanarhu: 3 },
  vhana: { vhavili: 2 },
};
const POSTNOUN_ADULT_COUNTS_INT: Record<string, Record<string, number>> = {
  abantwana: NGUNI_CLASS2_COUNTS_INT,
  abantu: NGUNI_CLASS2_COUNTS_INT,
  abadala: NGUNI_CLASS2_COUNTS_INT,
};

/**
 * Every stated count for a noun, in order. A labelled or immediate token after
 * the noun wins ("children: none" is zero, never a neighbour's number), then
 * the count word before it ("2 adults", "no children"). Range, hedged and
 * negated mentions contribute nothing.
 */
function countMentions(text: string, noun: RegExp, options: MentionOptions = {}): number[] {
  const values: number[] = [];
  for (const match of text.matchAll(noun)) {
    const matchEnd = match.index + match[0].length;
    const before = text.slice(Math.max(0, match.index - 24), match.index);
    if (
      options.skipAdultDependants &&
      /^dependants?$/i.test(match[0]) &&
      /\badults?\s*$/i.test(before)
    ) {
      continue;
    }
    if (
      options.skipDependantsAfter &&
      /^\s+dependants?\b/i.test(text.slice(matchEnd, matchEnd + 16))
    ) {
      continue;
    }
    const after = text.slice(matchEnd, matchEnd + 24);
    if (new RegExp(String.raw`^\s*[:=-]?\s*(?:${COUNT_TOKEN_INT})\s+or\s+so\b`, "i").test(after)) {
      continue;
    }
    let value = countAfterNoun(text, matchEnd);
    if (value === null && options.postNounCounts) {
      // Agreeing numeral after the noun: "izingane ezimbili", "bana ba bane"
      // (Sesotho writes the concord "ba" as a separate word before it).
      const table = options.postNounCounts[match[0].toLowerCase()];
      if (table) {
        const words = after.match(/[a-z][a-z'-]*/gi)?.map((word) => word.toLowerCase()) ?? [];
        const candidate =
          words[0] === "ba" || words[0] === "va" || words[0] === "vha" ? words[1] : words[0];
        if (candidate !== undefined && table[candidate] !== undefined) value = table[candidate];
      }
    }
    if (value === null) {
      if (isUnusableCountPrefix(before)) continue;
      const hits = [...before.matchAll(NUMBER_WORD_INT)];
      const last = hits[hits.length - 1];
      if (last) {
        // A number already followed by another count noun belongs to that
        // noun ("2 adults and izingane…"), never to this one.
        const afterNumber = before.slice(last.index + last[0].length);
        if (
          /\b(?:adults?|child|children|kinders?|kids?|volwassenes?|izingane|ingane|abantwana|umntwana|bana|mwana|vana|vhana|tingane|abadala|badzala)\b/i.test(
            afterNumber,
          )
        ) {
          continue;
        }
        // A list item belonging to the previous clause's subject: in "Ages
        // are 40 and 38, kids are 7 and 9" the number before "kids" is the
        // last adult age, and "kids" is the subject of "are" with its own
        // count after it. Reading 38 as a child count would refuse an
        // ordinary household as beyond the pricing range.
        if (
          /^\s*(?:are|is)\b/i.test(after) &&
          /\d+(?:\s*,\s*\d+|\s+and\s+\d+)+$/i.test(before.slice(0, last.index) + last[0])
        ) {
          continue;
        }
        value = wordToCountInt(last[1]);
      }
    }
    if (value !== null) values.push(value);
  }
  return values;
}

/** The last stated count inside the priced range; corrections win by coming last. */
function lastCountInRange(values: readonly number[], min: number, max: number): number | null {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (values[index] >= min && values[index] <= max) return values[index];
  }
  return null;
}

const CHILD_NOUN_INT =
  /\b(?:child|children|kinders|kind|kid|kids|izingane|ingane|abantwana|umntwana|bana|mwana|vana|vhana|tingane|ngwana|nwana|dependant|dependent)s?\b/i;
const CHILD_NOUNS_INT =
  /\b(?:child|children|kinders|kind|kid|kids|izingane|ingane|abantwana|umntwana|bana|mwana|vana|vhana|tingane|ngwana|nwana|dependant|dependent)s?\b/gi;
const ADULT_NOUNS_INT = /\b(?:volwassenes|volwassene|abadala|baholo|badzala|abantu|adults?)\b/gi;

/**
 * How many children the segment states, or null when it only hints at some:
 * "2 children", "no children", "Children: 0", "2 child dependants". The last
 * stated count wins, so "not 2 children, just 1 child" reads as one.
 */
export function statedChildCount(text: string): number | null {
  if (/\b(?:childless|no dependants?|no dependents?)\b/i.test(text)) return 0;
  return lastCountInRange(
    countMentions(text, CHILD_NOUNS_INT, {
      skipAdultDependants: true,
      postNounCounts: POSTNOUN_CHILD_COUNTS_INT,
    }),
    0,
    10,
  );
}

/** How many adults the segment states, including "just me" as one. */
export function statedAdultCount(text: string): number | null {
  const stated = lastCountInRange(
    countMentions(text, ADULT_NOUNS_INT, {
      skipDependantsAfter: true,
      postNounCounts: POSTNOUN_ADULT_COUNTS_INT,
    }),
    1,
    6,
  );
  if (stated !== null) return stated;
  return /\b(?:single|just me|only me)\b/i.test(text) ? 1 : null;
}

/** Whether the text right after a match says the ages are in months, not years. */
function followedByMonths(text: string, matchEnd: number): boolean {
  return /^\s*(?:,\s*)?(?:\d+\s*)?months?\b/i.test(text.slice(matchEnd, matchEnd + 24));
}

const AGE_WORD_INT = String.raw`zero|one|two|three|four|five|six|seven|eight|nine|ten|een|twee|drie|vier|vyf|ses|sewe|agt|nege|tien|kunye|kubili|kuthathu|kune|kuhlanu|kuyisithupha|kuyisikhombisa|kuyisishiyagalombili|kuyisishiyagalolunye|ishumi|inye|zimbini|zintathu|zine|zintlanu|zintandathu|zisixhenxe|zisibhozo|zisithoba|zilishumi|ngwe|pedi|thathu|nne|hlano|tsheletseng|supileng|robileng|robong|leshumi|yinwe|mbiri|nharhu|mune|ntlhanu|ntsevu|nthihi|mbili|raru|thanu|thataro|thano|nwe|mbirhi|nkombo|nhungu|nkaye|khume|tharo|tshela|supa|seswai|senyane|lesome|thatsheletseng`;

/**
 * The children's ages, when a complete list is stated: "child ages: 7, 9",
 * "children aged 7 and 9", "children are 7 and 9", "aged seven and nine",
 * "twins aged 6", or the submitted line "- childAges: 7, 9". A list that does
 * not cover every stated child is trusted not at all: a partial list would
 * price the missing children at guesses. Ages stated in months are not years
 * and are likewise not trusted. The last valid list wins, for corrections.
 */
function statedChildAgesList(text: string, children: number | null): number[] | undefined {
  // "Twins aged 6" (or triplets, quadruplets) states one age for each child.
  const MULTIPLES: Record<string, number> = { twins: 2, triplets: 3, quadruplets: 4 };
  const multiple =
    /\b(twins|triplets|quadruplets)\b\s*,?\s*(?:aged\s+)?(\d{1,2})\b/i.exec(text) ??
    new RegExp(
      String.raw`\b(twins|triplets|quadruplets)\b\s*,?\s*(?:aged\s+)?(${AGE_WORD_INT})\b`,
      "i",
    ).exec(text);
  if (multiple && !followedByMonths(text, multiple.index + multiple[0].length)) {
    const count = MULTIPLES[multiple[1].toLowerCase()];
    const age = wordToCountInt(multiple[2]);
    if (age !== null && age >= 0 && age <= 30 && (children === null || children === count)) {
      return Array.from({ length: count }, () => age);
    }
  }

  const digitList = String.raw`(\d+(?:\s*(?:,|and|&|;|en)\s*\d+)*)`;
  const digitListMany = String.raw`(\d+(?:\s*(?:,|and|&|;|en)\s*\d+)+)`;
  const wordList = String.raw`((?:${AGE_WORD_INT})(?:\s*(?:,|and|&|;|en)\s*(?:${AGE_WORD_INT}))+)`;
  const patterns: Array<{ pattern: RegExp; words: boolean }> = [
    { pattern: new RegExp(String.raw`\bchild\s*ages?\s*[:=]?\s*${digitList}`, "i"), words: false },
    {
      pattern: new RegExp(
        String.raw`\b(?:children|kids)\s*,?\s+(?:aged\s+|are\s+)?${digitListMany}`,
        "i",
      ),
      words: false,
    },
  ];
  if (CHILD_NOUN_INT.test(text)) {
    patterns.push(
      { pattern: new RegExp(String.raw`\baged\s+${digitListMany}`, "i"), words: false },
      // Afrikaans: "kinders van 7 en 9" states the ages right after the noun.
      {
        pattern: new RegExp(String.raw`\bkinders?\s+van\s+${digitListMany}`, "i"),
        words: false,
      },
      {
        pattern: new RegExp(
          String.raw`\b(?:ages?|ouderdomme|ouderdom)\s*[:=]?\s*${digitListMany}`,
          "i",
        ),
        words: false,
      },
      { pattern: new RegExp(String.raw`\bchild\s*ages?\s*[:=]?\s*${wordList}`, "i"), words: true },
      {
        pattern: new RegExp(
          String.raw`\b(?:children|kids|child)\s*,?\s+(?:aged\s+|are\s+)?${wordList}`,
          "i",
        ),
        words: true,
      },
      { pattern: new RegExp(String.raw`\baged\s+${wordList}`, "i"), words: true },
      {
        pattern: new RegExp(String.raw`\b(?:ages?|ouderdomme|ouderdom)\s*[:=]?\s*${wordList}`, "i"),
        words: true,
      },
    );
  }
  // One child, one age: "child aged 8". Only a single-age reading is trusted,
  // and only beside a child noun or when the stated count is already one.
  // A following list separator means the age belongs to a list, not a single.
  if (children === null || children === 1) {
    const notListDigit = String.raw`(?!\s*(?:,|and|&|;|en)\s*\d)`;
    const notListWord = String.raw`(?!\s*(?:,|and|&|;|en)\s*(?:${AGE_WORD_INT}|\d))`;
    patterns.push(
      {
        pattern: new RegExp(
          String.raw`\b(?:children|child|kids)\s+aged\s+(\d{1,2})\b${notListDigit}`,
          "i",
        ),
        words: false,
      },
      {
        pattern: new RegExp(
          String.raw`\b(?:children|child|kids)\s+aged\s+(${AGE_WORD_INT})\b${notListWord}`,
          "i",
        ),
        words: true,
      },
    );
    if (children === 1) {
      patterns.push(
        {
          pattern: new RegExp(
            String.raw`\b(?:ages?|ouderdomme|ouderdom)\s*[:=]?\s*(\d{1,2})\b${notListDigit}`,
            "i",
          ),
          words: false,
        },
        {
          pattern: new RegExp(String.raw`\baged\s+(\d{1,2})\b${notListDigit}`, "i"),
          words: false,
        },
        {
          pattern: new RegExp(String.raw`\baged\s+(${AGE_WORD_INT})\b${notListWord}`, "i"),
          words: true,
        },
      );
    }
  }
  // Every valid list is a candidate; the last one stated wins, so a
  // correction ("aged 9 and 11, actually aged 7 and 9") supersedes the list
  // it replaces whichever pattern happens to match each phrasing.
  let best: { index: number; ages: number[] } | undefined;
  for (const { pattern, words } of patterns) {
    for (const match of text.matchAll(new RegExp(pattern.source, "gi"))) {
      const matchEnd = match.index + match[0].length;
      if (followedByMonths(text, matchEnd)) continue;
      // "aged 2.5 years" truncates to 2 if the decimal tail is ignored.
      if (/^\.\d/.test(text.slice(matchEnd, matchEnd + 3))) continue;
      const ages = words
        ? [...match[1].matchAll(new RegExp(String.raw`\b${AGE_WORD_INT}\b`, "gi"))].map((hit) =>
            wordToCountInt(hit[0]),
          )
        : [...match[1].matchAll(/\d+/g)].map((hit) => Number(hit[0]));
      // Ages over 30 stay in the candidate: the segment reading reclassifies
      // those dependants as adults instead of discarding the whole list.
      if (ages.length === 0 || ages.some((age) => age === null || age < 0)) continue;
      if (children !== null && ages.length !== children) continue;
      if (!best || match.index > best.index) best = { index: match.index, ages: ages as number[] };
    }
  }
  return best?.ages;
}

/** The province named in the text, when exactly one is. */
function statedProvince(text: string): string | undefined {
  const found = PROVINCES.filter((province) =>
    new RegExp(String.raw`\b${province.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\b`, "i").test(text),
  );
  return found.length === 1 ? found[0] : undefined;
}

const MONTH_NUMBER_INT: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const MONTH_NAME_INT = String.raw`january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec`;

/**
 * The principal member's date of birth, when labelled and valid: ISO,
 * day/month/year, or prose ("15 May 1990", "May 15, 1990"), each only beside
 * a date-of-birth label or "born", so an unrelated date in the prompt is
 * never promoted to a birth date.
 */
function statedDateOfBirth(text: string): string | undefined {
  const label = String.raw`(?:dateOfBirth|date of birth|d\.?o\.?b\.?|born)(?![a-z])`;
  const pad = (value: number): string => String(value).padStart(2, "0");
  const candidate = (year: number, month: number, day: number): string | undefined => {
    const iso = `${year}-${pad(month)}-${pad(day)}`;
    return validateStep("dateOfBirth", iso) === null ? iso : undefined;
  };

  const iso = new RegExp(String.raw`\b${label}[^\d]{0,12}?(\d{4})-(\d{2})-(\d{2})`, "i").exec(text);
  if (iso) return candidate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const slash = new RegExp(
    String.raw`\b${label}[^\d]{0,12}?(\d{1,2})[/-](\d{1,2})[/-](\d{4})`,
    "i",
  ).exec(text);
  if (slash) return candidate(Number(slash[3]), Number(slash[2]), Number(slash[1]));

  const proseDmy = new RegExp(
    String.raw`\b${label}[^\d]{0,12}?(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTH_NAME_INT})\.?\s+(\d{4})`,
    "i",
  ).exec(text);
  if (proseDmy) {
    const month = MONTH_NUMBER_INT[proseDmy[2].toLowerCase().slice(0, 3)];
    if (month) return candidate(Number(proseDmy[3]), month, Number(proseDmy[1]));
  }

  const proseMdy = new RegExp(
    String.raw`\b${label}[A-Za-z ,:]{0,12}?(${MONTH_NAME_INT})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})`,
    "i",
  ).exec(text);
  if (proseMdy) {
    const month = MONTH_NUMBER_INT[proseMdy[1].toLowerCase().slice(0, 3)];
    if (month) return candidate(Number(proseMdy[3]), month, Number(proseMdy[2]));
  }
  return undefined;
}

/**
 * The principal member's age in years, when stated as an age: "I am 40",
 * "40-year-old", "ageYears: 40". A child-age phrase never counts, and two
 * different adult ages trust neither.
 */
function statedAgeYears(text: string): number | undefined {
  const patterns = [
    /\bageYears\s*[:=]\s*(\d{1,3})\b/gi,
    /\b(?:i\s*am|i'm|im)\s*(\d{1,3})\b/gi,
    /\bage\s*[:=]?\s*(\d{1,3})\b/gi,
    /\bturned\s+(\d{1,3})\b/gi,
    /\baged\s+(\d{1,3})\b/gi,
    /\b(\d{1,3})\s*[-\s]?\s*years?\s*old\b/gi,
  ];
  const values = new Set<number>();
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      // "children aged 7 and 9" is a child age, never the principal member's.
      const before = text.slice(Math.max(0, match.index - 24), match.index);
      if (/\b(?:child|children|kids|kid)\b/i.test(before)) continue;
      const age = Number(match[1]);
      if (age >= 18 && age <= 100) values.add(age);
    }
  }
  return values.size === 1 ? [...values][0] : undefined;
}

/** Years of prior scheme cover, when stated in either word order. */
function statedCreditableYears(text: string): number | undefined {
  const match =
    /\bcreditableCoverYears\s*[:=]\s*(\d{1,2})\b/i.exec(text) ??
    /\b(\d{1,2})\s*(?:years?\s+of\s+|years?['’]\s+)?(?:scheme|medical aid|medical scheme)\s+cover\b/i.exec(
      text,
    ) ??
    /\b(?:scheme|medical aid|medical scheme)\s+cover\s+(?:for\s+)?(\d{1,2})\s*years?\b/i.exec(text);
  if (!match) return undefined;
  const years = Number(match[1]);
  return validateStep("creditableCoverYears", years) === null ? years : undefined;
}

/**
 * Creditable years derived from "cover since 2015" when the member's age is
 * also stated: years of cover before age 21 do not count, so the span is
 * trimmed to the years lived as an adult. Without an age the start year
 * alone cannot name a creditable span, and nothing is derived.
 */
function statedCreditableSince(text: string, ageYears: number | undefined): number | undefined {
  if (ageYears === undefined) return undefined;
  const match =
    /\b(?:scheme|medical aid|medical scheme)\s+cover\s+since\s+(\d{4})\b/i.exec(text) ??
    /\bon\s+(?:scheme|medical aid|medical scheme)\s+cover\s+since\s+(\d{4})\b/i.exec(text) ??
    /\bcover\s+since\s+(\d{4})\b/i.exec(text);
  if (!match) return undefined;
  const span = new Date().getFullYear() - Number(match[1]);
  if (span < 0) return undefined;
  const ageAtStart = ageYears - span;
  const creditable = ageAtStart >= 21 ? span : Math.max(0, ageYears - 21);
  return validateStep("creditableCoverYears", creditable) === null ? creditable : undefined;
}

const ORDINAL_WORDS_INT: Record<string, number> = {
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
};

/** The last ordinal child mentioned ("a third child"), when any is. */
function statedOrdinalChildCount(text: string): number | null {
  const values: number[] = [];
  for (const match of text.matchAll(
    /\b(second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+(?:child|kid|dependant)\b/gi,
  )) {
    values.push(ORDINAL_WORDS_INT[match[1].toLowerCase()]);
  }
  for (const match of text.matchAll(/\b(\d+)(?:st|nd|rd|th)\s+(?:child|kid|dependant)\b/gi)) {
    values.push(Number(match[1]));
  }
  return values.length > 0 ? values[values.length - 1] : null;
}

/** The household total in "family of four", when stated. */
function statedFamilyTotal(text: string): number | undefined {
  const match = /\bfamily\s+of\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(
    text,
  );
  if (!match) return undefined;
  const total = wordToCountInt(match[1]) ?? Number(match[1]);
  return total !== null && total >= 1 && total <= 12 ? total : undefined;
}

/**
 * Two adults from "me, my wife and 2 kids", when no other adult is mentioned:
 * any further adult role (mother, flatmate, sibling) makes the count unsafe
 * to infer, so the field is asked instead.
 */
function statedSpouseAdults(text: string): number | null {
  if (
    /\b(?:mother|father|mum|mom|dad|parent|brother|sister|sibling|flatmate|roommate|friend|daughter|son|moeder|vader|broer|suster|vriend|dogter|seun)\b/i.test(
      text,
    )
  ) {
    return null;
  }
  const couple =
    /\b(?:me|myself)\s*(?:,|and)\s+(?:my\s+)?(?:wife|husband|partner|spouse)\b/i.test(text) ||
    /\b(?:my\s+)?(?:wife|husband|partner|spouse)\s+and\s+(?:me|i)\b/i.test(text) ||
    /\bek\s*(?:,|en)\s+my\s+(?:vrou|man|lewenmaat)\b/i.test(text) ||
    /\bmy\s+(?:vrou|man)\s+en\s+ek\b/i.test(text) ||
    /\bthe two of us\b/i.test(text) ||
    // "A couple with 2 kids" names the pair as the subject; "a couple of
    // kids" is a quantity of children and must never read as two adults.
    (/\bcouple\b/i.test(text) && !/\bcouple\s+of\b/i.test(text));
  return couple ? 2 : null;
}

/** Values read deterministically from the person's own words. */
export interface StatedDetails {
  adults?: number;
  children?: number;
  childAges?: number[];
  province?: string;
  dateOfBirth?: string;
  /** Derived from "I am 40" and kin; an intake answer carries the date instead. */
  ageYears?: number;
  creditableCoverYears?: number;
}

/** One segment's stated values: the typed words, or the profile line alone. */
function extractStatedSegment(segment: string): StatedDetails {
  const stated: StatedDetails = {};

  let children = statedChildCount(segment);
  let childAges = statedChildAgesList(segment, children);
  if (childAges !== undefined && children === null && childAges.length <= 10)
    children = childAges.length;
  // "…and a third child" raises the count past any shorter stated list, whose
  // ages then no longer cover every child and are not trusted.
  const ordinal = statedOrdinalChildCount(segment);
  if (ordinal !== null && (children === null || ordinal > children)) {
    children = ordinal;
    if (childAges !== undefined && childAges.length !== ordinal) childAges = undefined;
  }

  let adults = statedAdultCount(segment);
  // A dependant listed over the child-age ceiling is an adult for pricing:
  // move them across instead of asking for an age the card rejects. The
  // speaker is the principal member, so an unstated adult count becomes the
  // principal plus each grown dependant.
  if (childAges !== undefined) {
    const grownCount = childAges.filter((age) => age > 30).length;
    if (grownCount > 0) {
      childAges = childAges.filter((age) => age <= 30);
      if (childAges.length === 0) childAges = undefined;
      children = Math.max(0, (children ?? grownCount) - grownCount);
      adults = adults === null ? 1 + grownCount : adults + grownCount;
    }
  }
  const familyTotal = statedFamilyTotal(segment);
  if (familyTotal !== undefined) {
    if (adults === null && children !== null) {
      const inferred = familyTotal - children;
      if (inferred >= 1 && inferred <= 6) adults = inferred;
    } else if (children === null && adults !== null) {
      const inferred = familyTotal - adults;
      if (inferred >= 0 && inferred <= 10) children = inferred;
    }
  }
  if (adults === null) adults = statedSpouseAdults(segment);

  if (children !== null) stated.children = children;
  if (childAges !== undefined) stated.childAges = childAges;
  if (adults !== null) stated.adults = adults;
  const province = statedProvince(segment);
  if (province !== undefined) stated.province = province;
  const dateOfBirth = statedDateOfBirth(segment);
  if (dateOfBirth !== undefined) stated.dateOfBirth = dateOfBirth;
  const ageYears = statedAgeYears(segment);
  if (ageYears !== undefined) stated.ageYears = ageYears;
  const creditableCoverYears =
    statedCreditableYears(segment) ?? statedCreditableSince(segment, ageYears);
  if (creditableCoverYears !== undefined) stated.creditableCoverYears = creditableCoverYears;
  return stated;
}

/** Overlay only the fields the later reading actually states. */
function overlayStated(under: StatedDetails, over: StatedDetails): StatedDetails {
  const merged: StatedDetails = { ...under };
  for (const key of Object.keys(over) as Array<keyof StatedDetails>) {
    if (over[key] !== undefined) (merged as Record<string, unknown>)[key] = over[key];
  }
  // A count changed after its ages were listed leaves a partial list behind:
  // never carry ages that do not cover the merged child count.
  if (
    merged.children !== undefined &&
    merged.childAges !== undefined &&
    merged.childAges.length !== merged.children
  ) {
    delete merged.childAges;
  }
  return merged;
}

/**
 * What the message already states, read before anything is asked. Extraction
 * is deliberately narrow: counts, child ages, province, date of birth, age
 * and prior cover years have one unambiguous reading. Amounts stay with the
 * model, which already copies them correctly, because a rand figure's role
 * (sum insured, loan, budget) depends on the product being compared.
 *
 * A Profile line appended to the message is read as a separate, lower segment:
 * values the person just typed win over the saved profile, and the profile
 * only fills what the typed words leave unstated.
 */
export function statedDetailsFromText(text: string): StatedDetails {
  const profileIndex = text.search(/\n\s*Profile\s*:/);
  if (profileIndex < 0) return extractStatedSegment(text);
  const typed = extractStatedSegment(text.slice(0, profileIndex));
  const saved = extractStatedSegment(text.slice(profileIndex));
  return overlayStated(saved, typed);
}

/**
 * Whether a message prices a hypothetical rather than the household itself
 * ("what if we had a third child"). A hypothetical prices its own turn, but
 * it must not become the household later turns carry forward.
 */
export function isCounterfactualText(text: string): boolean {
  return /\b(?:what if|if we had|if they had|hypothetically|instead|one day|someday|planning to have|expecting)\b/i.test(
    text,
  );
}

/**
 * The household change a hypothetical asks for, as a delta: "one more adult",
 * "two extra children", "an additional adult", "one less adult", "drop a
 * child". The change is relative to the household the conversation already
 * states, so an absolute reading never applies. Returns null when the text
 * states no increment or the noun is ambiguous — a wrong reading here would
 * invent dependants, never raise a count.
 */
export function counterfactualDelta(text: string): { adults?: number; children?: number } | null {
  const noun = String.raw`(?:adults?|child|children|kids?|dependant|dependants|volwassenes?|abadala|baholo|badzala|abantu)`;
  const word = String.raw`(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)`;
  const kind = (nounName: string): "adults" | "children" =>
    /(?:adult|volwassenes?|abadala|baholo|badzala|abantu)/i.test(nounName) ? "adults" : "children";
  let match = new RegExp(
    String.raw`\b(${word})\s+(?:more|extra|additional)\s+(${noun})\b`,
    "i",
  ).exec(text);
  if (match) {
    const n = wordToCountInt(match[1]) ?? Number(match[1]);
    if (Number.isFinite(n) && n > 0) return { [kind(match[2])]: n };
  }
  match = new RegExp(
    String.raw`\b(?:another|an?\s+extra|one\s+extra|another\s+one)\s+(${noun})\b`,
    "i",
  ).exec(text);
  if (match) return { [kind(match[1])]: 1 };
  match = new RegExp(String.raw`\b(${word})\s+(?:less|fewer)\s+(${noun})\b`, "i").exec(text);
  if (match) {
    const n = wordToCountInt(match[1]) ?? Number(match[1]);
    if (Number.isFinite(n) && n > 0) return { [kind(match[2])]: -n };
  }
  match = new RegExp(
    String.raw`\b(?:drop|remove|lose|losing|take|subtract|give\s+up)\s+(${word}|a|an|another)\s+(${noun})\b`,
    "i",
  ).exec(text);
  if (match) {
    const raw = match[1].toLowerCase();
    const n = /^(?:another|an?|one)$/.test(raw) ? 1 : (wordToCountInt(raw) ?? Number(raw));
    if (Number.isFinite(n) && n > 0) return { [kind(match[2])]: -n };
  }
  return null;
}

/**
 * What the whole conversation states, latest message winning per field, so a
 * follow-up ("now with 3 children") supersedes the counts from the first ask
 * while fields it does not mention carry over from earlier turns. An earlier
 * hypothetical turn is dropped once a later turn exists; the hypothetical
 * prices its own turn because it is the latest text then.
 *
 * A hypothetical that asks for a household change ("one more adult") is
 * read as a delta on the household so far — never as an absolute count the
 * words do not state. Ages that no longer cover the changed household are
 * discarded: a partial list would price added or removed children at guesses.
 */
export function mergeStatedDetails(texts: readonly string[]): StatedDetails {
  let merged: StatedDetails = {};
  texts.forEach((text, index) => {
    if (index < texts.length - 1 && isCounterfactualText(text)) return;
    const delta = counterfactualDelta(text);
    if (delta) {
      const raw = statedDetailsFromText(text);
      const passthrough: StatedDetails = { ...raw };
      delete passthrough.adults;
      delete passthrough.children;
      delete passthrough.childAges;
      merged = overlayStated(merged, passthrough);
      if (delta.adults !== undefined && merged.adults !== undefined) {
        merged.adults = Math.min(6, Math.max(1, merged.adults + delta.adults));
      }
      if (delta.children !== undefined && merged.children !== undefined) {
        merged.children = Math.min(10, Math.max(0, merged.children + delta.children));
        merged.childAges = undefined;
      }
      return;
    }
    merged = overlayStated(merged, statedDetailsFromText(text));
  });
  return merged;
}

/** Stated values in intake-answer shape, for seeding and submitting. */
export function statedToIntakeAnswers(stated: StatedDetails): IntakeAnswers {
  const answers: IntakeAnswers = {};
  if (stated.dateOfBirth !== undefined) answers.dateOfBirth = stated.dateOfBirth;
  else if (stated.ageYears !== undefined) answers.ageYears = stated.ageYears;
  if (stated.children !== undefined) answers.children = stated.children;
  if (stated.childAges !== undefined) answers.childAges = stated.childAges;
  if (stated.adults !== undefined) answers.adults = stated.adults;
  if (stated.creditableCoverYears !== undefined)
    answers.creditableCoverYears = stated.creditableCoverYears;
  if (stated.province !== undefined) answers.province = stated.province;
  return answers;
}

export function statedIntakeAnswers(text: string): IntakeAnswers {
  return statedToIntakeAnswers(statedDetailsFromText(text));
}

/**
 * Intake answers with stated values merged underneath: what the person
 * already said rides along with what they answered on the card, and an answer
 * on the card always wins over the extraction. An empty answer (a skipped
 * optional step) never erases a stated value.
 */
export function withStated(answers: IntakeAnswers, stated: StatedDetails): IntakeAnswers {
  const merged: IntakeAnswers = { ...statedToIntakeAnswers(stated) };
  for (const [rawId, value] of Object.entries(answers)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    (merged as Record<string, unknown>)[rawId] = value;
  }
  return merged;
}

export function withStatedDetails(answers: IntakeAnswers, text: string): IntakeAnswers {
  return withStated(answers, statedDetailsFromText(text));
}

/* -------------------------------------------------------------------------- */
/* One-line sentence fill                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Deterministic, role-labelled reading of one sentence typed inside an intake
 * card. Only roles that map to a field the card actually asks are filled, and
 * two different figures for the same role are rejected rather than guessed.
 * Household facts come from the existing `statedDetailsFromText` extractor.
 */
export function parseSentenceDetails(text: string, fields: readonly FieldId[]): IntakeAnswers {
  const allowed = new Set<FieldId>(fields);
  if (allowed.has("children")) allowed.add("childAges");
  if (allowed.has("creditProduct") || allowed.has("loanProduct")) {
    allowed.add("loanAmount");
    allowed.add("loanTerm");
  }
  if (allowed.has("creditProduct")) {
    allowed.add("cardLimit");
    allowed.add("cardBalance");
    allowed.add("cardPayment");
  }

  const answers = statedToIntakeAnswers(statedDetailsFromText(text));
  for (const id of Object.keys(answers) as FieldId[]) {
    if (!allowed.has(id)) delete (answers as Record<string, unknown>)[id];
  }

  const amountToken = String.raw`(?:zar\s*|r\s*)?(\d[\d\s.,]*(?:million|thousand|k|m)?)`;
  const rolePatterns: Partial<Record<FieldId, RegExp>> = {
    monthlyIncome: new RegExp(
      String.raw`\b(?:income|earn(?:s|ing)?|salary|wage|take[- ]home|paycheck|paycheque)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
    chronicSpend: new RegExp(
      String.raw`\b(?:chronic|meds|medication|medicine)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
    sumInsured: new RegExp(
      String.raw`\b(?:sum insured|sum covered|cover(?:ed)?|insured)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
    loanAmount: new RegExp(
      String.raw`\b(?:borrow|loan|bond|mortgage)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
    cardBalance: new RegExp(
      String.raw`\b(?:owe|owing|balance|outstanding|settle)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
    cardLimit: new RegExp(String.raw`\blimit\b[^\d\n]{0,24}?${amountToken}`, "gi"),
    cardPayment: new RegExp(
      String.raw`\b(?:pay|payment|repay)\b[^\d\n]{0,24}?${amountToken}`,
      "gi",
    ),
  };

  for (const [rawId, pattern] of Object.entries(rolePatterns) as Array<[FieldId, RegExp]>) {
    if (!allowed.has(rawId)) continue;
    const values = new Set<number>();
    for (const match of text.matchAll(pattern)) {
      const raw = match[1]?.replace(/[.,\s]+$/, "").trim();
      if (!raw) continue;
      const amount = readRand(raw);
      if (amount !== null && amount > 0) values.add(amount);
    }
    // A second, different figure for the same role is ambiguous: leave it for
    // the person to enter in the step rather than pick one.
    if (values.size === 1) (answers as Record<string, unknown>)[rawId] = [...values][0];
  }

  if (allowed.has("loanTerm")) {
    const months = new Set<number>();
    for (const match of text.matchAll(
      /\b(?:over|for|term(?:\s+of)?|repay(?:ed)?(?:\s+over)?)\s+(\d{1,3})\s*(?:years?|yrs?)\b/gi,
    )) {
      const years = Number(match[1]);
      if (years >= 1 && years <= 30) months.add(years * 12);
    }
    for (const match of text.matchAll(/\b(\d{1,3})[-\s]year\s+(?:loan|bond|mortgage)\b/gi)) {
      const years = Number(match[1]);
      if (years >= 1 && years <= 30) months.add(years * 12);
    }
    for (const match of text.matchAll(
      /\b(?:over|for|term(?:\s+of)?|repay(?:ed)?(?:\s+over)?)\s+(\d{1,3})\s*months?\b/gi,
    )) {
      const count = Number(match[1]);
      if (count >= 6 && count <= 360) months.add(count);
    }
    const term = termOptions(text);
    const validTerm = [...months].filter((value) => value >= term.min && value <= term.max);
    if (new Set(validTerm).size === 1) answers.loanTerm = validTerm[0];
  }

  return answers;
}
/** The stated values as one line for the turn gate: "adults=2, children=2". */
export function formatStatedDetails(stated: StatedDetails): string {
  const parts: string[] = [];
  if (stated.adults !== undefined) parts.push(`adults=${stated.adults}`);
  if (stated.children !== undefined) parts.push(`children=${stated.children}`);
  if (stated.childAges !== undefined) parts.push(`childAges=[${stated.childAges.join(", ")}]`);
  if (stated.province !== undefined) parts.push(`province=${stated.province}`);
  if (stated.dateOfBirth !== undefined) parts.push(`dateOfBirth=${stated.dateOfBirth}`);
  if (stated.ageYears !== undefined) parts.push(`ageYears=${stated.ageYears}`);
  if (stated.creditableCoverYears !== undefined)
    parts.push(`creditableCoverYears=${stated.creditableCoverYears}`);
  return parts.join(", ");
}

/* -------------------------------------------------------------------------- */
/* Turn guard                                                                  */
/* -------------------------------------------------------------------------- */

const DECLINE =
  /\b(?:rather not|(?:can(?:no|')t|do not|don't) share|skip (?:the )?details|just explain|answer generally|do not price)\b/i;

/** The person has asked not to share details. Nothing may be priced from it. */
export function declinedDetails(text: string): boolean {
  return DECLINE.test(text);
}

const NETWORK_PATTERNS = [
  /\bis\s+(?:[a-z][a-z'-]*\s+){1,5}hospital\s+covered\b/i,
  // A network *question*, not the word alone: a submitted province line
  // ("network note only") must never read as a hospital-list ask.
  /\b(?:which hospitals?|hospital list|network hospitals?|hospital network|hospitals? (?:are|is) covered|covered hospitals?)\b/i,
  // A named hospital/facility asked about against the network ("Is Netcare
  // in my network?"), still a network question, never a priced ask.
  /\bis\s+(?:[a-z][a-z'-]*\s+){0,2}?in\s+(?:my|the|your)\s+network\b/i,
  /\b(?:hospitals?|doctors?|specialists?|facilities|facility|providers?)\b[^.\n]{0,30}\bin\s+(?:my|the|your)\s+network\b/i,
];

/** Whether the turn asks which hospitals/providers a plan covers. */
export function networkQuestion(text: string): boolean {
  return !networkDefinition(text) && NETWORK_PATTERNS.some((pattern) => pattern.test(text));
}

// Only standalone definitions. A named facility, plan or second question
// must still go through the coverage guard.
function networkDefinition(text: string): boolean {
  return /^(?:explain how (?:a |the )?hospital network works|how does (?:a |the )?hospital network work|what is a hospital network)[.?!]?$/i.test(
    text.trim(),
  );
}

const UNPRICEABLE = [
  ...NETWORK_PATTERNS,
  /\b(?:live|current) rate card\b|\brate card today\b|\beffective rate\b/i,
  /\brank\b[^.\n]{0,60}\b(?:medical|car|insurance|loan)\b[^.\n]{0,40}\b(?:against|vs|versus)\b/i,
];

/**
 * Whether the stated household is larger than the engines price (the medical
 * schemas cap adults at 6 and children at 10). Such a household cannot be
 * entered on the intake card either, so asking would dead-end: the turn is
 * refused with the limit named instead.
 */
export function householdBeyondPricingRange(text: string): boolean {
  const profileIndex = text.search(/\n\s*Profile\s*:/);
  const segments =
    profileIndex < 0 ? [text] : [text.slice(0, profileIndex), text.slice(profileIndex)];
  for (const segment of segments) {
    const stated = extractStatedSegment(segment);
    if ((stated.adults ?? 0) > 6 || (stated.children ?? 0) > 10) return true;
    if ((stated.childAges?.length ?? 0) > 10) return true;
    // Raw mentions the range-checked reading drops ("8 adults") still count.
    if (
      lastCountInRange(
        countMentions(segment, ADULT_NOUNS_INT, { skipDependantsAfter: true }),
        7,
        99,
      ) !== null
    ) {
      return true;
    }
    if (
      lastCountInRange(
        countMentions(segment, CHILD_NOUNS_INT, { skipAdultDependants: true }),
        11,
        99,
      ) !== null
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Questions the data cannot answer, whatever details the person gives.
 *
 * This is deliberately narrow: it only names the capabilities IMPOSSIBLE.md
 * records as blocked. The route uses it to close the tools for the first step,
 * so the model cannot quietly price a guessed age on its way to a "no".
 */
export function cannotBePricedWithTools(text: string): boolean {
  if (networkDefinition(text)) return false;
  // A submitted details message is machine-composed answers, never a fresh
  // ask: its own wording ("network note only") must not refuse the pricing
  // turn it exists to enable.
  if (text.trimStart().startsWith("Details from the intake card:")) return false;
  if (householdBeyondPricingRange(text)) return true;
  if (UNPRICEABLE.some((pattern) => pattern.test(text))) return true;
  // Named kinds with no dataset are refused here, from the product
  // registry, so a new unsupported ask is one registry line. A mixed ask
  // that also names a supported product is not refused whole: the model
  // prices the supported part and refuses the other with its own card.
  const kindRefused =
    quoteChecks(text).length > 0 || isUnsupportedProductAsk(text) || isUnregisteredKindAsk(text);
  if (!kindRefused) return false;
  return productsForText(text).length === 0;
}
