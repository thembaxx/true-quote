import { formatZar } from "@/lib/engine/money";
import { PROVINCES, type Profile } from "@/lib/profile";

/**
 * Intake field registry.
 *
 * The intake card collects only details the engines can price: age, adults and
 * dependent ages, children, a budget ceiling, chronic spend, province for network
 * notes, self-employment for credit caveats, and the insurance and loan amounts.
 *
 * This module is pure TypeScript: no React, no UI components.
 */

export const FIELD_IDS = [
  "dateOfBirth",
  "children",
  "adults",
  "additionalAdultAges",
  "childAges",
  "monthlyIncome",
  "chronicSpend",
  "province",
  "selfEmployed",
  "sumInsured",
  "loanAmount",
  "loanTerm",
] as const;

export type FieldId = (typeof FIELD_IDS)[number];

/** Raw value a control can hand to `validateStep`. */
export type IntakeValue = string | number | boolean | number[] | null | undefined;

export interface IntakeAnswers {
  dateOfBirth?: string;
  children?: number;
  adults?: number;
  additionalAdultAges?: number[];
  childAges?: number[];
  monthlyIncome?: number;
  chronicSpend?: number;
  province?: string;
  selfEmployed?: boolean;
  sumInsured?: number;
  loanAmount?: number;
  loanTerm?: number;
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
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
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
  if (isEmpty(value)) return fail("adults", "required", "Choose how many adults are on the policy.");
  const number = toNumber(value);
  if (number === null || !Number.isInteger(number)) {
    return fail("adults", "invalid", "Enter the number of adults as a whole number.");
  }
  if (number < 1 || number > 6) {
    return fail("adults", "out_of_range", "Adults must be between 1 and 6.");
  }
  return null;
}

/**
 * One age per dependant. An absent list is allowed: the engine then uses the
 * base rate for that kind. A present list must be the right length and in range.
 */
function validateAgeList(
  fieldId: FieldId,
  value: IntakeValue,
  expectedCount: number,
  range: { min: number; max: number; noun: string; offset: number; countLabel: string },
): IntakeError | null {
  if (isEmpty(value)) return null;
  if (!Array.isArray(value)) {
    return fail(fieldId, "invalid", `Enter ${range.noun.toLowerCase()} ages as a list.`);
  }

  if (value.length !== expectedCount) {
    return fail(
      fieldId,
      "invalid",
      `Enter ${expectedCount} ${range.noun.toLowerCase()} ${
        expectedCount === 1 ? "age" : "ages"
      } for ${range.countLabel}.`,
    );
  }

  for (const [index, raw] of value.entries()) {
    const label = `${range.noun} ${index + range.offset} age`;
    // A draft restored from storage can hold null at an empty slot, so treat
    // each entry as a raw intake value rather than a guaranteed number.
    const entry = raw as IntakeValue;
    if (entry === undefined || entry === null || entry === "") {
      return fail(fieldId, "required", `Enter ${label}.`);
    }
    const age = toNumber(entry);
    if (age === null || !Number.isInteger(age)) {
      return fail(fieldId, "invalid", `Enter ${label} as a whole number.`);
    }
    if (age < range.min || age > range.max) {
      return fail(
        fieldId,
        "out_of_range",
        `${label} must be between ${range.min} and ${range.max}.`,
      );
    }
  }
  return null;
}

function validateAdditionalAdultAges(
  value: IntakeValue,
  answers: IntakeAnswers = {},
): IntakeError | null {
  const adults = toNumber(answers.adults ?? 1) ?? 1;
  return validateAgeList("additionalAdultAges", value, Math.max(adults - 1, 0), {
    min: 18,
    max: 100,
    noun: "Adult",
    offset: 2,
    countLabel: `${adults} ${adults === 1 ? "adult" : "adults"}`,
  });
}

function validateChildAges(value: IntakeValue, answers: IntakeAnswers = {}): IntakeError | null {
  const children = toNumber(answers.children ?? 0) ?? 0;
  return validateAgeList("childAges", value, Math.max(children, 0), {
    min: 0,
    max: 24,
    noun: "Child",
    offset: 1,
    countLabel: `${children} ${children === 1 ? "child" : "children"}`,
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
  return validateNumberRange("loanAmount", value, {
    min: 1_000,
    max: 500_000,
    label: "Loan amount",
  });
}

function validateLoanTerm(value: IntakeValue): IntakeError | null {
  return validateNumberRange("loanTerm", value, {
    min: 6,
    max: 72,
    integer: true,
    label: "Loan term in months",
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
        input: "mainMemberAge",
        tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"],
        note: "ageFromDateOfBirth",
      },
      {
        input: "ageYears",
        tools: ["searchInsuranceQuotes", "planHousehold"],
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
  additionalAdultAges: {
    id: "additionalAdultAges",
    label: "Additional adult ages",
    question: "How old are the other adults on the policy?",
    helper: "One age per extra adult. No age uses the base rate.",
    control: "ages",
    required: false,
    profileKey: "additionalAdultAges",
    toolMappings: [
      {
        input: "additionalAdultAges",
        tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"],
      },
    ],
    validate: validateAdditionalAdultAges,
  },
  childAges: {
    id: "childAges",
    label: "Child ages",
    question: "How old are the children on your cover?",
    helper: "One age per child. No age uses the base rate.",
    control: "ages",
    required: false,
    profileKey: "childAges",
    toolMappings: [
      {
        input: "childAges",
        tools: ["searchMedicalPlans", "planMedicalYear", "planHousehold"],
      },
    ],
    validate: validateChildAges,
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
    toolMappings: [
      { input: "chronicMonthlyZar", tools: ["planMedicalYear", "planHousehold"] },
    ],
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
    toolMappings: [
      { input: "sumInsuredZar", tools: ["searchInsuranceQuotes", "planHousehold"] },
    ],
    validate: validateSumInsured,
  },
  loanAmount: {
    id: "loanAmount",
    label: "Loan amount",
    question: "How much do you want to borrow?",
    helper: "R1 000 to R500 000.",
    control: "money",
    required: false,
    profileKey: null,
    toolMappings: [
      { input: "principalZar", tools: ["calculateCreditOptions", "planHousehold"] },
    ],
    validate: validateLoanAmount,
  },
  loanTerm: {
    id: "loanTerm",
    label: "Loan term",
    question: "Over how many months?",
    helper: "6 to 72 months.",
    control: "stepper",
    required: false,
    profileKey: null,
    toolMappings: [
      { input: "termMonths", tools: ["calculateCreditOptions", "planHousehold"] },
    ],
    validate: validateLoanTerm,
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

/**
 * Keeps dependent age lists in step with their counts. Called whenever a count
 * changes, so a stale age cannot fail the next step's validation.
 */
export function trimDependentAges(answers: IntakeAnswers): IntakeAnswers {
  const next: IntakeAnswers = { ...answers };
  if (Array.isArray(next.additionalAdultAges)) {
    const adults = toNumber(next.adults ?? 1) ?? 1;
    next.additionalAdultAges = next.additionalAdultAges.slice(0, Math.max(adults - 1, 0));
  }
  if (Array.isArray(next.childAges)) {
    const children = toNumber(next.children ?? 0) ?? 0;
    next.childAges = next.childAges.slice(0, Math.max(children, 0));
  }
  return next;
}

/* -------------------------------------------------------------------------- */
/* Steps                                                                       */
/* -------------------------------------------------------------------------- */

function isPositiveNumber(value: IntakeValue): boolean {
  const number = toNumber(value);
  return number !== null && number > 0;
}

/**
 * Base steps plus dependent follow-ups, derived locally and deterministically.
 *
 * The engines price extra adults and child ages, so the counts add their age
 * steps: one additional-adult step when there is more than one adult, and one
 * child-age step when there is at least one child. A loan amount still adds its
 * term step. Ids are never repeated.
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
    push(id);
    if (id === "adults" && (toNumber(answers.adults) ?? 1) > 1) push("additionalAdultAges");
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
    lines.push(`- mainMemberAge: ${age} (date of birth ${answers.dateOfBirth})`);
  }

  if (!isEmpty(answers.children)) {
    lines.push(`- children: ${answers.children}`);
  }

  if (Array.isArray(answers.childAges) && answers.childAges.length > 0) {
    lines.push(`- childAges: ${answers.childAges.join(", ")}`);
  }

  if (!isEmpty(answers.adults)) {
    const adults = answers.adults as number;
    const ages = Array.isArray(answers.additionalAdultAges)
      ? answers.additionalAdultAges.filter((age) => typeof age === "number")
      : [];
    const ageNote = ages.length > 0 ? ` (additional adult ages: ${ages.join(", ")})` : "";
    lines.push(`- adults: ${adults}${ageNote}`);
  }

  if (Array.isArray(answers.additionalAdultAges) && answers.additionalAdultAges.length > 0) {
    if (isEmpty(answers.adults)) {
      lines.push(`- additionalAdultAges: ${answers.additionalAdultAges.join(", ")}`);
    }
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

  if (lines.length === 0) return "No details collected yet.";

  return [
    "Details from the intake card:",
    ...lines,
    "Use these values when calling the tools. Income is a budget ceiling, not a premium.",
  ].join("\n");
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
  return UNPRICEABLE.some((pattern) => pattern.test(text));
}

const AGE_EVIDENCE = [
  /\b(?:1[89]|[2-9]\d|100)\s*[-\s]?\s*(?:year|yr)s?(?:\s*old)?\b/i,
  /\b(?:i\s*am|i'm|im|aged|age)\s*(?:1[89]|[2-9]\d|100)\b/i,
  /\b(?:19|20)\d{2}-\d{2}-\d{2}\b/,
  /\b(?:born|dob|date of birth)\b/i,
  /\bmainMemberAge\s*[:=]\s*\d+/i,
];

const ADULT_EVIDENCE = [
  /\b(?:\d+|one|two|three|four|five|six)\s*adults?\b/i,
  /\badults?\s*[:=]\s*\d+/i,
  /\b(?:single|just me|only me)\b/i,
];

const CHILD_EVIDENCE = [
  /\b(?:\d+|no|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b[^.\n]{0,24}\b(?:child|children|kid|kids|dependant|dependent)s?\b/i,
  /\b(?:child|children|kid|kids|dependant|dependent)s?\b[^.\n]{0,24}\b(?:\d+|none|no|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i,
  /\bchildren\s*[:=]\s*\d+/i,
  /\b(?:single|childless|no dependants?|no dependents?)\b/i,
];

const RAND_AMOUNT = /\b(?:R\s?)?\d{1,3}(?:[\s,]\d{3})+\b|\bR\s?\d{4,}\b|\b\d{4,}\b/i;
const TERM_EVIDENCE = /\b\d+\s*(?:months?|years?)\b|\bterm\b/i;

const anyMatch = (patterns: readonly RegExp[], text: string): boolean =>
  patterns.some((pattern) => pattern.test(text));

/**
 * The required tool inputs a turn has not supplied, read from the person's own
 * words (the Profile line is part of the message, so it counts too).
 *
 * This is a guard, not a parser. It exists to stop a tool from being priced with
 * an invented age or child count: a false positive only asks an extra question,
 * while a false negative would put a made-up figure on the desk. It is biased
 * toward asking.
 */
export function missingRequiredDetails(text: string): FieldId[] {
  const lower = text.toLowerCase();
  const medical = /\b(medical|medical aid|hospital plan|hospital cover|scheme|health cover)\b/.test(lower);
  const insurance = /\b(insurance|car cover|home cover|contents|life cover)\b/.test(lower);
  const credit = /\b(loan|credit|borrow|finance)\b/.test(lower);
  const household = /\b(household|everything|all together|combined)\b/.test(lower);

  if (!medical && !insurance && !credit && !household) return [];

  // A decline is not a pricing request: do not repeat the card or force a tool.
  const declinesDetails =
    /\b(?:rather not|prefer not|don'?t want to share|do not want to share|won'?t share|will not share|not share(?:ing)? my details|no details|skip (?:the )?details|without (?:my )?details)\b/i.test(
      lower,
    ) || /\b(?:just )?explain (?:it )?generally\b/i.test(lower);
  if (declinesDetails) return [];

  // Only a pricing request gets the guard. A conceptual question about a plan
  // is answered in prose and must not be turned into a form.
  const pricing =
    /\b(compare|quote|quotes|cheapest|price|pricing|cost|premium|options?|how much|afford|looking for|need)\b/.test(
      lower,
    ) ||
    /\b(my|me|i|we|our|family)\b/.test(lower) ||
    /\bfor\s+(?:r\s?)?\d/i.test(lower) ||
    // A rand amount plus a borrowing word is a request for a figure, even when
    // no other pricing word appears, as in "Car loan for a R300 000 car".
    (RAND_AMOUNT.test(text) && /\b(?:loan|borrow|finance|credit)\b/.test(lower));
  if (!pricing) return [];

  const missing: FieldId[] = [];
  const add = (id: FieldId) => {
    if (!missing.includes(id)) missing.push(id);
  };

  if (medical || insurance || household) {
    if (!anyMatch(AGE_EVIDENCE, text)) add("dateOfBirth");
  }
  if ((medical || household) && !anyMatch(CHILD_EVIDENCE, text)) add("children");
  if (insurance && !RAND_AMOUNT.test(text)) add("sumInsured");
  if (credit && !RAND_AMOUNT.test(text)) add("loanAmount");
  if (credit && !TERM_EVIDENCE.test(text)) add("loanTerm");
  if (household && !RAND_AMOUNT.test(text) && !/\bbudget\b/i.test(text)) add("monthlyIncome");

  // Once a card is needed anyway, ask for the household shape that the
  // medical engine can now price. The age-list steps only render when the
  // counts call for them, so adding them here costs nothing for a single
  // person and gives a family the per-dependent questions it needs.
  if (missing.length > 0 && (medical || household)) {
    if (!anyMatch(ADULT_EVIDENCE, text)) add("adults");
    if (missing.includes("adults") || missing.includes("children")) {
      add("additionalAdultAges");
      add("childAges");
    }
  }

  return FIELD_IDS.filter((id) => missing.includes(id));
}
