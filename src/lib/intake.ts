import { formatZar } from "@/lib/engine/money";
import { PROVINCES, type Profile } from "@/lib/profile";
import { isUnsupportedProductAsk } from "@/lib/products";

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
] as const;

export type FieldId = (typeof FIELD_IDS)[number];

/** Raw value a control can hand to `validateStep`. */
export type IntakeValue = string | number | boolean | number[] | null | undefined;

export interface IntakeAnswers {
  dateOfBirth?: string;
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
  /** Select options, when `control` is "select". */
  options?: readonly string[];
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

function parseDateOnly(value: string): Date | null {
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

function toDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const dateOnly = parseDateOnly(value);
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

function validateDateOfBirth(value: IntakeValue): IntakeError | null {
  if (isEmpty(value)) return fail("dateOfBirth", "required", "Enter your date of birth.");
  const text = toText(value);
  const date = parseDateOnly(text);
  if (!date) return fail("dateOfBirth", "invalid", "Enter a valid date as yyyy-mm-dd.");

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date > today) return fail("dateOfBirth", "future", "Date of birth cannot be in the future.");

  const age = ageFromDateOfBirth(date, today);
  if (age < 18) return fail("dateOfBirth", "too_young", "You must be at least 18 years old.");
  // The medical and insurance schemas cap age at 100.
  if (age > 100) return fail("dateOfBirth", "out_of_range", "Age must be 100 or less.");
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
  if (value.length !== children) {
    return fail("childAges", "invalid", `Enter ${children} child age${children === 1 ? "" : "s"}.`);
  }
  for (const [index, raw] of value.entries()) {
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
  return validateNumberRange("sumInsured", value, {
    min: 1_000,
    max: 100_000_000,
    label: "Sum insured",
  });
}

function validateLoanAmount(value: IntakeValue): IntakeError | null {
  // One amount field serves personal loans and home loans; each tool schema
  // applies its own ceiling when the turn is priced.
  return validateNumberRange("loanAmount", value, {
    min: 1_000,
    max: 12_000_000,
    label: "Loan amount",
  });
}

function validateLoanTerm(value: IntakeValue): IntakeError | null {
  return validateNumberRange("loanTerm", value, {
    min: 6,
    max: 360,
    integer: true,
    label: "Loan term in months",
  });
}

function validateCardBalance(value: IntakeValue): IntakeError | null {
  return validateNumberRange("cardBalance", value, {
    min: 100,
    max: 1_000_000,
    label: "Card balance",
  });
}

function validateCardPayment(value: IntakeValue): IntakeError | null {
  return validateNumberRange("cardPayment", value, {
    min: 100,
    max: 1_000_000,
    label: "Monthly card payment",
  });
}

/* -------------------------------------------------------------------------- */
/* Registry                                                                    */
/* -------------------------------------------------------------------------- */

export const FIELDS: Record<FieldId, FieldDefinition> = {
  dateOfBirth: {
    id: "dateOfBirth",
    label: "Date of birth",
    question: "When were you born?",
    helper: "Prices the cover. You must be 18 or older.",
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
  sumInsured: {
    id: "sumInsured",
    label: "Sum insured",
    question: "How much cover do you need?",
    helper: "The value of what you are covering.",
    control: "money",
    required: false,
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
    required: false,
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
    question: "Over how many months?",
    helper: "Months to repay over. Personal loans run to 72 months; home loans to 360.",
    control: "stepper",
    required: false,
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
    required: true,
    profileKey: null,
    toolMappings: [{ input: "balanceZar", tools: ["calculateCreditCardOptions"] }],
    validate: validateCardBalance,
  },
  cardPayment: {
    id: "cardPayment",
    label: "Monthly card payment",
    question: "What can you pay each month?",
    helper: "The same amount every month until the balance settles.",
    control: "money",
    required: true,
    profileKey: null,
    toolMappings: [{ input: "monthlyPaymentZar", tools: ["calculateCreditCardOptions"] }],
    validate: validateCardPayment,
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

  if (!isEmpty(answers.dateOfBirth)) {
    const age = ageFromDateOfBirth(answers.dateOfBirth as string);
    lines.push(`- ageYears: ${age} (date of birth ${answers.dateOfBirth})`);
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
      return value ? `Children aged ${value}` : null;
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
  for (const line of withoutProfile.split("\n")) {
    const match = /^-\s+([A-Za-z]+):\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    const phrase = detailPhrase(match[1], match[2]);
    if (phrase) phrases.push(phrase);
  }

  return phrases.length > 0
    ? `Details shared: ${phrases.join(" · ")}`
    : "Details shared for this comparison";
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

const UNPRICEABLE = [
  /\b(?:network|hospital list|which hospitals?|hospitals? (?:are|is) covered|covered hospitals?)\b/i,
  /\b(?:live|current) rate card\b|\brate card today\b|\beffective rate\b/i,
  /\brank\b[^.\n]{0,60}\b(?:medical|car|insurance|loan)\b[^.\n]{0,40}\b(?:against|vs|versus)\b/i,
];

/**
 * Questions the data cannot answer, whatever details the person gives.
 *
 * This is deliberately narrow: it only names the capabilities IMPOSSIBLE.md
 * records as blocked. The route uses it to close the tools for the first step,
 * so the model cannot quietly price a guessed age on its way to a "no".
 */
export function cannotBePricedWithTools(text: string): boolean {
  // Named products with no dataset are refused here, from the product
  // registry, so a new unsupported ask is one registry line.
  if (isUnsupportedProductAsk(text)) return true;
  return UNPRICEABLE.some((pattern) => pattern.test(text));
}
