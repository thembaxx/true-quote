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
};

const NUMBER_WORD_INT = /\b(\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi;

function wordToCountInt(raw: string): number | null {
  const word = raw.toLowerCase();
  if (word in COUNT_WORDS_INT) return COUNT_WORDS_INT[word];
  const value = Number(word);
  return Number.isFinite(value) ? value : null;
}

const COUNT_TOKEN_INT = String.raw`\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten`;

/**
 * A count immediately after a noun: "children: 2", "children: none", "adults 2".
 * Only the first token after the noun counts, so "adults and 2 children" never
 * lends the children their number to the adults. A token followed by a list
 * ("children 7 and 9") is an age list, not a count, and reads as no value.
 */
function countAfterNoun(text: string, matchEnd: number): number | null {
  const after = text.slice(matchEnd, matchEnd + 24);
  const hit = new RegExp(String.raw`^\s*[:=]?\s*(${COUNT_TOKEN_INT})\b`, "i").exec(after);
  if (!hit) return null;
  const rest = after.slice(hit[0].length);
  if (new RegExp(String.raw`^\s*(?:,|and)\s*(?:${COUNT_TOKEN_INT})\b`, "i").test(rest)) {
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
    new RegExp(String.raw`\b(?:family|household)\s+of\s+${token},?$`, "i").test(trimmed) ||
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
}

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
    if (new RegExp(String.raw`^\s*[:=]?\s*(?:${COUNT_TOKEN_INT})\s+or\s+so\b`, "i").test(after)) {
      continue;
    }
    let value = countAfterNoun(text, matchEnd);
    if (value === null) {
      if (isUnusableCountPrefix(before)) continue;
      const hits = [...before.matchAll(NUMBER_WORD_INT)];
      value = hits.length > 0 ? wordToCountInt(hits[hits.length - 1][1]) : null;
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

const CHILD_NOUN_INT = /\b(?:child|children|kid|kids|dependant|dependent)s?\b/i;
const CHILD_NOUNS_INT = /\b(?:child|children|kid|kids|dependant|dependent)s?\b/gi;
const ADULT_NOUNS_INT = /\badults?\b/gi;

/**
 * How many children the segment states, or null when it only hints at some:
 * "2 children", "no children", "Children: 0", "2 child dependants". The last
 * stated count wins, so "not 2 children, just 1 child" reads as one.
 */
export function statedChildCount(text: string): number | null {
  if (/\b(?:childless|no dependants?|no dependents?)\b/i.test(text)) return 0;
  return lastCountInRange(
    countMentions(text, CHILD_NOUNS_INT, { skipAdultDependants: true }),
    0,
    10,
  );
}

/** How many adults the segment states, including "just me" as one. */
export function statedAdultCount(text: string): number | null {
  const stated = lastCountInRange(
    countMentions(text, ADULT_NOUNS_INT, { skipDependantsAfter: true }),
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

const AGE_WORD_INT = String.raw`zero|one|two|three|four|five|six|seven|eight|nine|ten`;

/**
 * The children's ages, when a complete list is stated: "child ages: 7, 9",
 * "children aged 7 and 9", "children are 7 and 9", "aged seven and nine",
 * "twins aged 6", or the submitted line "- childAges: 7, 9". A list that does
 * not cover every stated child is trusted not at all: a partial list would
 * price the missing children at guesses. Ages stated in months are not years
 * and are likewise not trusted. The last valid list wins, for corrections.
 */
function statedChildAgesList(text: string, children: number | null): number[] | undefined {
  // "Twins aged 6" states one age for two children.
  const twin =
    /\btwins\b\s*,?\s*(?:aged\s+)?(\d{1,2})\b/i.exec(text) ??
    new RegExp(String.raw`\btwins\b\s*,?\s*(?:aged\s+)?(${AGE_WORD_INT})\b`, "i").exec(text);
  if (twin && !followedByMonths(text, twin.index + twin[0].length)) {
    const age = wordToCountInt(twin[1]);
    if (age !== null && age >= 0 && age <= 30 && (children === null || children === 2)) {
      return [age, age];
    }
  }

  const digitList = String.raw`(\d+(?:\s*(?:,|and)\s*\d+)*)`;
  const digitListMany = String.raw`(\d+(?:\s*(?:,|and)\s*\d+)+)`;
  const wordList = String.raw`((?:${AGE_WORD_INT})(?:\s*(?:,|and)\s*(?:${AGE_WORD_INT}))+)`;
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
      { pattern: new RegExp(String.raw`\bages?\s+${digitListMany}`, "i"), words: false },
      { pattern: new RegExp(String.raw`\bchild\s*ages?\s*[:=]?\s*${wordList}`, "i"), words: true },
      {
        pattern: new RegExp(
          String.raw`\b(?:children|kids|child)\s*,?\s+(?:aged\s+|are\s+)?${wordList}`,
          "i",
        ),
        words: true,
      },
      { pattern: new RegExp(String.raw`\baged\s+${wordList}`, "i"), words: true },
      { pattern: new RegExp(String.raw`\bages?\s+${wordList}`, "i"), words: true },
    );
  }
  // One child, one age: "child aged 8". Only a single-age reading is trusted,
  // and only beside a child noun or when the stated count is already one.
  if (children === null || children === 1) {
    patterns.push(
      { pattern: /\b(?:children|child|kids)\s+aged\s+(\d{1,2})\b/i, words: false },
      {
        pattern: new RegExp(
          String.raw`\b(?:children|child|kids)\s+aged\s+(${AGE_WORD_INT})\b`,
          "i",
        ),
        words: true,
      },
    );
    if (children === 1) {
      patterns.push(
        { pattern: /\baged\s+(\d{1,2})\b/i, words: false },
        { pattern: new RegExp(String.raw`\baged\s+(${AGE_WORD_INT})\b`, "i"), words: true },
      );
    }
  }
  // Every valid list is a candidate; the last one stated wins, so a
  // correction ("aged 9 and 11, actually aged 7 and 9") supersedes the list
  // it replaces whichever pattern happens to match each phrasing.
  let best: { index: number; ages: number[] } | undefined;
  for (const { pattern, words } of patterns) {
    for (const match of text.matchAll(new RegExp(pattern.source, "gi"))) {
      if (followedByMonths(text, match.index + match[0].length)) continue;
      const ages = words
        ? [...match[1].matchAll(new RegExp(String.raw`\b${AGE_WORD_INT}\b`, "gi"))].map((hit) =>
            wordToCountInt(hit[0]),
          )
        : [...match[1].matchAll(/\d+/g)].map((hit) => Number(hit[0]));
      if (ages.length === 0 || ages.some((age) => age === null || age < 0 || age > 30)) continue;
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
  const label = String.raw`(?:dateOfBirth|date of birth|dob|born)`;
  const pad = (value: number): string => String(value).padStart(2, "0");
  const candidate = (year: number, month: number, day: number): string | undefined => {
    const iso = `${year}-${pad(month)}-${pad(day)}`;
    return validateStep("dateOfBirth", iso) === null ? iso : undefined;
  };

  const iso = new RegExp(String.raw`\b${label}\b[^\d]{0,12}?(\d{4})-(\d{2})-(\d{2})`, "i").exec(
    text,
  );
  if (iso) return candidate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const slash = new RegExp(
    String.raw`\b${label}\b[^\d]{0,12}?(\d{1,2})[/-](\d{1,2})[/-](\d{4})`,
    "i",
  ).exec(text);
  if (slash) return candidate(Number(slash[3]), Number(slash[2]), Number(slash[1]));

  const proseDmy = new RegExp(
    String.raw`\b${label}\b[^\d]{0,12}?(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTH_NAME_INT})\.?\s+(\d{4})`,
    "i",
  ).exec(text);
  if (proseDmy) {
    const month = MONTH_NUMBER_INT[proseDmy[2].toLowerCase().slice(0, 3)];
    if (month) return candidate(Number(proseDmy[3]), month, Number(proseDmy[1]));
  }

  const proseMdy = new RegExp(
    String.raw`\b${label}\b[A-Za-z ,:]{0,12}?(${MONTH_NAME_INT})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})`,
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
    /\b(?:mother|father|mum|mom|dad|parent|brother|sister|sibling|flatmate|roommate|friend|daughter|son)\b/i.test(
      text,
    )
  ) {
    return null;
  }
  const couple =
    /\bme\s*(?:,|and)\s+(?:my\s+)?(?:wife|husband|partner|spouse)\b/i.test(text) ||
    /\b(?:my\s+)?(?:wife|husband|partner|spouse)\s+and\s+(?:me|i)\b/i.test(text);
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
  if (childAges !== undefined && children === null) children = childAges.length;
  // "…and a third child" raises the count past any shorter stated list, whose
  // ages then no longer cover every child and are not trusted.
  const ordinal = statedOrdinalChildCount(segment);
  if (ordinal !== null && (children === null || ordinal > children)) {
    children = ordinal;
    if (childAges !== undefined && childAges.length !== ordinal) childAges = undefined;
  }

  let adults = statedAdultCount(segment);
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
  const creditableCoverYears = statedCreditableYears(segment);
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
 * What the whole conversation states, latest message winning per field, so a
 * follow-up ("now with 3 children") supersedes the counts from the first ask
 * while fields it does not mention carry over from earlier turns.
 */
export function mergeStatedDetails(texts: readonly string[]): StatedDetails {
  let merged: StatedDetails = {};
  for (const text of texts) merged = overlayStated(merged, statedDetailsFromText(text));
  return merged;
}

/** Stated values in intake-answer shape, for seeding and submitting. */
export function statedToIntakeAnswers(stated: StatedDetails): IntakeAnswers {
  const answers: IntakeAnswers = {};
  if (stated.dateOfBirth !== undefined) answers.dateOfBirth = stated.dateOfBirth;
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
