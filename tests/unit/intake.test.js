// Invariants for the inline intake registry, its validators and its derivations.
// Run with `pnpm check:intake`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";
import * as fc from "fast-check";

// The app modules are imported dynamically: static imports are linked before the
// alias hooks run, and the app uses "@/..." specifiers.
import {
  FIELDS,
  FIELD_IDS,
  ageFromDateOfBirth,
  cannotBePricedWithTools,
  composeDetailsMessage,
  declinedDetails,
  deriveSteps,
  formatStatedDetails,
  householdBeyondPricingRange,
  counterfactualDelta,
  isCounterfactualText,
  mergeStatedDetails,
  statedDetailsFromText,
  suggestedMonthlyBudgetZar,
  userFacingText,
  validateStep,
  withStatedDetails,
} from "@/lib/intake";
import {
  canPriceDespiteDecline,
  isConceptualOnly,
  missingFields,
  missingRequiredDetails,
  requiredInputs,
  requirementsForTools,
  toolsForText,
} from "@/lib/requirements";
import { PROVIDERS } from "@/lib/providers";
import { DEFAULT_PROFILE } from "@/lib/profile";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { PERSONAL_INSURANCE_PLANS } from "@/lib/data/insurance-plans-personal";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { formatZar } from "@/lib/engine/money";
import {
  medicalSearchSchema,
  insuranceSearchSchema,
  creditSearchSchema,
  creditCardSearchSchema,
  creditCardLimitSearchSchema,
  homeLoanSearchSchema,
} from "@/lib/inputs";
import { tools } from "@/lib/tools";

// The three search schemas live in inputs.ts. The remaining tool schemas live in
// tools.ts, so every mapping is checked against the schema its tool actually uses.
const TOOL_SCHEMAS = {
  searchMedicalPlans: medicalSearchSchema,
  searchInsuranceQuotes: insuranceSearchSchema,
  calculateCreditOptions: creditSearchSchema,
  calculateCreditCardOptions: creditCardSearchSchema,
  searchCreditCards: creditCardLimitSearchSchema,
  calculateHomeLoanOptions: homeLoanSearchSchema,
  simulateOutOfPocket: tools.simulateOutOfPocket.inputSchema,
  planMedicalYear: tools.planMedicalYear.inputSchema,
  planHousehold: tools.planHousehold.inputSchema,
};

// Mapping inputs are leaf names: planHousehold nests insurance and loan fields
// (ageYears, sumInsuredZar, principalZar, termMonths) inside their objects.
function unwrap(schema) {
  let current = schema;
  while (current && typeof current.unwrap === "function") current = current.unwrap();
  return current;
}

function schemaPaths(schema, prefix = "") {
  const paths = [];
  const shape = unwrap(schema)?.shape;
  if (!shape) return paths;
  for (const [key, child] of Object.entries(shape)) {
    const path = prefix ? `${prefix}.${key}` : key;
    paths.push(path);
    paths.push(...schemaPaths(child, path));
  }
  return paths;
}

const pad = (value) => String(value).padStart(2, "0");
const dateOnly = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const yearsAgo = (years) => {
  const now = new Date();
  return dateOnly(new Date(now.getFullYear() - years, now.getMonth(), now.getDate()));
};

const tomorrow = () => {
  const now = new Date();
  return dateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
};

const CASES = [
  [
    "age counts a birthday only once the day has passed",
    () => {
      assert.equal(ageFromDateOfBirth("2000-06-15", "2024-06-14"), 23);
      assert.equal(ageFromDateOfBirth("2000-06-15", "2024-06-15"), 24);
      assert.equal(ageFromDateOfBirth("2000-06-15", "2024-06-16"), 24);
      assert.equal(ageFromDateOfBirth("2000-12-31", "2024-01-01"), 23);
      assert.equal(ageFromDateOfBirth("2000-01-01", "2024-12-31"), 24);
    },
  ],
  [
    "age handles a leap-year birthday",
    () => {
      assert.equal(ageFromDateOfBirth("2000-02-29", "2024-02-28"), 23);
      assert.equal(ageFromDateOfBirth("2000-02-29", "2024-02-29"), 24);
      assert.equal(ageFromDateOfBirth("2000-02-29", "2024-03-01"), 24);
      assert.equal(ageFromDateOfBirth("2004-02-29", "2025-03-01"), 21);
    },
  ],
  [
    "age rejects an invalid date",
    () => {
      assert.throws(() => ageFromDateOfBirth("not-a-date", "2024-01-01"), RangeError);
      assert.throws(() => ageFromDateOfBirth("2024-13-01", "2024-01-01"), RangeError);
      assert.throws(() => ageFromDateOfBirth("2000-01-01", new Date(Number.NaN)), RangeError);
    },
  ],
  [
    "date of birth must be real, in the past and adult",
    () => {
      assert.equal(validateStep("dateOfBirth", "")?.code, "required");
      assert.equal(validateStep("dateOfBirth", "not-a-date")?.code, "invalid");
      assert.equal(validateStep("dateOfBirth", tomorrow())?.code, "future");
      assert.equal(validateStep("dateOfBirth", yearsAgo(10))?.code, "too_young");
      assert.equal(validateStep("dateOfBirth", yearsAgo(30)), null);
    },
  ],
  [
    "children stay inside the priced range",
    () => {
      assert.equal(validateStep("children", 11)?.code, "out_of_range");
      assert.equal(validateStep("children", -1)?.code, "out_of_range");
      assert.equal(validateStep("children", 1.5)?.code, "invalid");
      assert.equal(validateStep("children", 0), null);
      assert.equal(validateStep("children", 3), null);
    },
  ],
  [
    "loan amount and term stay inside the engine ranges",
    () => {
      // One amount/term field serves personal loans and home loans, so the
      // intake range spans both; each tool schema applies its own ceiling.
      assert.equal(validateStep("loanAmount", 500)?.code, "out_of_range");
      assert.equal(validateStep("loanAmount", 12_000_001)?.code, "out_of_range");
      assert.equal(validateStep("loanAmount", 500_001), null);
      assert.equal(validateStep("loanAmount", "abc")?.code, "invalid");
      assert.equal(validateStep("loanAmount", "R50 000"), null);
      assert.equal(validateStep("loanTerm", 5)?.code, "out_of_range");
      assert.equal(validateStep("loanTerm", 361)?.code, "out_of_range");
      assert.equal(validateStep("loanTerm", 73), null);
      assert.equal(validateStep("loanTerm", 12.5)?.code, "invalid");
      assert.equal(validateStep("loanTerm", 240), null);
      assert.equal(validateStep("cardBalance", 50)?.code, "out_of_range");
      assert.equal(validateStep("cardBalance", 40_000), null);
      assert.equal(validateStep("cardPayment", "abc")?.code, "invalid");
      assert.equal(validateStep("cardPayment", 2_500), null);
      assert.equal(validateStep("cardLimit", 50)?.code, "out_of_range");
      assert.equal(validateStep("cardLimit", 5_000), null);
    },
  ],
  [
    "valid intake values have no error",
    () => {
      assert.equal(validateStep("monthlyIncome", 25_000), null);
      assert.equal(validateStep("chronicSpend", 800), null);
      assert.equal(validateStep("province", "Gauteng"), null);
      assert.equal(validateStep("province", "Atlantis")?.code, "invalid");
      assert.equal(validateStep("selfEmployed", true), null);
      assert.equal(validateStep("sumInsured", 250_000), null);
    },
  ],
  [
    "the range hint on a money field is the range the validator enforces",
    () => {
      // The hint under the input ("R1 000 to R12 000 000") is copy the person
      // reads before typing, so it may never drift from the rule that rejects
      // the answer. Each edge is checked against the real validator.
      const ranged = FIELD_IDS.filter((id) => FIELDS[id].range !== undefined);
      assert.ok(ranged.length >= 7, "money fields carry a range hint");
      for (const id of ranged) {
        const { min, max } = FIELDS[id].range;
        assert.notEqual(validateStep(id, min)?.code, "out_of_range", `${id} accepts its min`);
        assert.notEqual(validateStep(id, max)?.code, "out_of_range", `${id} accepts its max`);
        if (min > 0) {
          assert.equal(
            validateStep(id, min - 1)?.code,
            "out_of_range",
            `${id} rejects below its min`,
          );
        }
        assert.equal(
          validateStep(id, max + 1)?.code,
          "out_of_range",
          `${id} rejects above its max`,
        );
      }
    },
  ],
  [
    "a loan term step follows only a positive loan amount",
    () => {
      assert.deepEqual(deriveSteps(["loanAmount"], {}), ["loanAmount"]);
      assert.deepEqual(deriveSteps(["loanAmount"], { loanAmount: 0 }), ["loanAmount"]);
      assert.deepEqual(deriveSteps(["loanAmount"], { loanAmount: -10 }), ["loanAmount"]);
      assert.deepEqual(deriveSteps(["loanAmount"], { loanAmount: 50_000 }), [
        "loanAmount",
        "loanTerm",
      ]);
    },
  ],
  [
    "steps never repeat an id",
    () => {
      assert.deepEqual(deriveSteps(["loanTerm", "loanAmount"], { loanAmount: 50_000 }), [
        "loanTerm",
        "loanAmount",
      ]);
      assert.deepEqual(deriveSteps(["children", "children"], {}), ["children"]);
    },
  ],
  [
    "steps preserve the order they are given",
    () => {
      assert.deepEqual(deriveSteps(["province", "dateOfBirth", "children"], {}), [
        "province",
        "dateOfBirth",
        "children",
      ]);
    },
  ],
  [
    "a child count adds its age step",
    () => {
      assert.deepEqual(deriveSteps(["adults"], { adults: 2 }), ["adults"]);
      assert.deepEqual(deriveSteps(["children"], { children: 0 }), ["children"]);
      assert.deepEqual(deriveSteps(["children"], { children: 2 }), ["children", "childAges"]);
      assert.deepEqual(deriveSteps(["children", "adults"], { children: 1, adults: 3 }), [
        "children",
        "childAges",
        "adults",
      ]);
    },
  ],
  [
    "a step listed twice appears once",
    () => {
      assert.deepEqual(deriveSteps(["children", "children"], { children: 2 }), [
        "children",
        "childAges",
      ]);
      assert.deepEqual(deriveSteps(["adults", "children", "adults"], {}), ["adults", "children"]);
    },
  ],
  [
    "a loan term follows its amount, and a count keeps every listed step",
    () => {
      assert.deepEqual(deriveSteps(["loanAmount", "loanTerm"], { loanAmount: 0 }), ["loanAmount"]);
      assert.deepEqual(deriveSteps(["loanAmount", "loanTerm"], { loanAmount: 50_000 }), [
        "loanAmount",
        "loanTerm",
      ]);
      // A card that asks only for the term keeps it: there is no amount to clear.
      assert.deepEqual(deriveSteps(["loanTerm"], {}), ["loanTerm"]);
      const family = ["dateOfBirth", "children", "adults"];
      assert.deepEqual(deriveSteps(family, { children: 0, adults: 1 }), family);
    },
  ],
  [
    "the registry collects child ages but no adult ages",
    () => {
      assert.equal("additionalAdultAges" in FIELDS, false);
      assert.equal("childAges" in FIELDS, true);
      // Date of birth feeds insurance age and the medical late-joiner estimate.
      const mapping = FIELDS.dateOfBirth.toolMappings.find((row) => row.input === "ageYears");
      assert.ok(mapping, "no ageYears mapping");
      assert.ok(mapping.tools.includes("searchInsuranceQuotes"));
      assert.ok(mapping.tools.includes("searchMedicalPlans"));
    },
  ],
  [
    "adults stay inside the priced range",
    () => {
      assert.equal(validateStep("adults", "")?.code, "required");
      assert.equal(validateStep("adults", 0)?.code, "out_of_range");
      assert.equal(validateStep("adults", 7)?.code, "out_of_range");
      assert.equal(validateStep("adults", 1.5)?.code, "invalid");
      assert.equal(validateStep("adults", 1), null);
      assert.equal(validateStep("adults", 6), null);
    },
  ],
  [
    "the composed message carries counts and any child ages",
    () => {
      const message = composeDetailsMessage({ children: 2, childAges: [6, 9], adults: 2 });
      assert.ok(message.includes("- children: 2"), message);
      assert.ok(message.includes("- childAges: 6, 9"), message);
      assert.ok(message.includes("- adults: 2"), message);
    },
  ],
  [
    "child ages match the child count and stay in range",
    () => {
      assert.equal(validateStep("childAges", [6], { children: 2 })?.code, "invalid");
      assert.equal(validateStep("childAges", [31], { children: 1 })?.code, "out_of_range");
      assert.equal(validateStep("childAges", [-1], { children: 1 })?.code, "out_of_range");
      assert.equal(validateStep("childAges", [6, 9], { children: 2 }), null);
      // An absent list is allowed: every child then pays the child rate.
      assert.equal(validateStep("childAges", undefined, { children: 2 }), null);
    },
  ],
  [
    "every remaining field's profile key resolves",
    () => {
      for (const id of FIELD_IDS) {
        const key = FIELDS[id].profileKey;
        if (!key) continue;
        assert.ok(key in DEFAULT_PROFILE, `${id}: ${key} is not a Profile key`);
      }
    },
  ],
  [
    "a family medical comparison asks for children, their ages and adults",
    () => {
      assert.deepEqual(missingRequiredDetails("Compare medical aid for my family"), [
        "children",
        "childAges",
        "adults",
      ]);
    },
  ],
  [
    "a stated age and child count still leave the adult count and child ages",
    () => {
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for a 34-year-old with two children"),
        ["childAges", "adults"],
      );
    },
  ],
  [
    "no children still needs the adult count, and no child ages",
    () => {
      assert.deepEqual(missingRequiredDetails("Compare medical aid. I have no children."), [
        "adults",
      ]);
      assert.deepEqual(missingRequiredDetails("Compare medical aid. Children: 0."), ["adults"]);
    },
  ],
  [
    "stated counts and province are never asked again, only the child ages",
    () => {
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for 2 adults and 2 children in Gauteng."),
        ["childAges"],
      );
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for two adults and two children in Gauteng."),
        ["childAges"],
      );
    },
  ],
  [
    "stated counts with stated child ages leave nothing missing",
    () => {
      assert.deepEqual(
        missingRequiredDetails(
          "Compare medical aid for 2 adults and 2 children in Gauteng, children aged 7 and 9.",
        ),
        [],
      );
      assert.deepEqual(
        missingRequiredDetails(
          "Compare medical aid for 2 adults and 2 children, child ages: 7, 9.",
        ),
        [],
      );
    },
  ],
  [
    "a partial child-age list is not trusted as given",
    () => {
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for 2 adults and 2 children, child ages: 7."),
        ["childAges"],
      );
    },
  ],
  [
    "a submitted details turn is not re-asked for the skipped child ages",
    () => {
      assert.deepEqual(
        missingFields(["searchMedicalPlans"], composeDetailsMessage({ adults: 2, children: 2 })),
        [],
      );
    },
  ],
  [
    "the stated details are read from the person's words",
    () => {
      const stated = statedDetailsFromText(
        "Compare medical aid for 2 adults and 2 children in Gauteng.",
      );
      assert.equal(stated.adults, 2);
      assert.equal(stated.children, 2);
      assert.equal(stated.province, "Gauteng");
      assert.equal(stated.childAges, undefined);
      assert.equal(stated.ageYears, undefined);
      assert.match(formatStatedDetails(stated), /adults=2/);
      assert.match(formatStatedDetails(stated), /children=2/);
      assert.match(formatStatedDetails(stated), /province=Gauteng/);
    },
  ],
  [
    "child ages are read in their stated forms, never as the member's age",
    () => {
      for (const text of [
        "2 adults and 2 children aged 7 and 9",
        "2 adults and 2 children, ages 7 and 9",
        "2 adults, kids aged 7 and 9",
      ]) {
        const stated = statedDetailsFromText(text);
        assert.deepEqual(stated.childAges, [7, 9], text);
        assert.equal(stated.children, 2, text);
        assert.equal(stated.ageYears, undefined, text);
      }
      assert.deepEqual(statedDetailsFromText("- childAges: 6, 9").childAges, [6, 9]);
      const partial = statedDetailsFromText("3 children, child ages: 7, 9");
      assert.equal(partial.childAges, undefined);
      // One child, one age, in either phrasing.
      assert.deepEqual(statedDetailsFromText("2 adults and 1 child aged 8").childAges, [8]);
      assert.deepEqual(statedDetailsFromText("1 child, aged 8").childAges, [8]);
      // One age for two stated children is a partial list: not trusted.
      assert.equal(statedDetailsFromText("2 children aged 8").childAges, undefined);
    },
  ],
  [
    "counts, birth date, age and prior cover are read when stated",
    () => {
      const solo = statedDetailsFromText("Compare medical aid for 1 adult with no children.");
      assert.equal(solo.adults, 1);
      assert.equal(solo.children, 0);

      const profiled = statedDetailsFromText(
        "I am 40 years old, date of birth 1986-01-15, 12 years of medical scheme cover.",
      );
      assert.equal(profiled.ageYears, 40);
      assert.equal(profiled.dateOfBirth, "1986-01-15");
      assert.equal(profiled.creditableCoverYears, 12);

      // Two provinces named, or none, extract nothing.
      assert.equal(statedDetailsFromText("from Western Cape to Gauteng").province, undefined);
      assert.equal(statedDetailsFromText("Compare medical aid for my family.").province, undefined);
    },
  ],
  [
    "stated values ride along under the card answers, and answers win",
    () => {
      const merged = withStatedDetails(
        { childAges: [7, 9] },
        "Compare medical aid for 2 adults and 2 children in Gauteng.",
      );
      assert.deepEqual(merged, {
        adults: 2,
        children: 2,
        childAges: [7, 9],
        province: "Gauteng",
      });

      const corrected = withStatedDetails({ children: 1 }, "Compare medical aid for 2 children.");
      assert.equal(corrected.children, 1);

      const skipped = withStatedDetails(
        { childAges: [] },
        "Compare medical aid for 2 adults and 2 children aged 7 and 9.",
      );
      assert.deepEqual(skipped.childAges, [7, 9]);
    },
  ],
  [
    "a child-ages step stays visible with a stated count as its context",
    () => {
      assert.deepEqual(deriveSteps(["childAges"], { children: 2 }), ["childAges"]);
      assert.deepEqual(deriveSteps(["childAges"], { children: 0 }), []);
    },
  ],
  [
    "none labels and adult dependants never lend a count",
    () => {
      const none = statedDetailsFromText("Compare medical aid for 2 adults and children: none.");
      assert.equal(none.children, 0);
      assert.equal(none.adults, 2);
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults, kids: none.").children,
        0,
      );

      const dependants = statedDetailsFromText(
        "Compare medical aid for 2 adult dependants and 3 child dependants.",
      );
      assert.equal(dependants.children, 3);
      assert.equal(dependants.adults, undefined);

      const principal = statedDetailsFromText(
        "Compare medical aid for the principal member plus 1 adult dependant, no children.",
      );
      assert.equal(principal.children, 0);
      assert.equal(principal.adults, undefined);
      assert.deepEqual(
        missingRequiredDetails(
          "Compare medical aid for the principal member plus 1 adult dependant, no children.",
        ),
        ["adults"],
      );
    },
  ],
  [
    "ranges and hedges state no count, corrections supersede",
    () => {
      for (const text of [
        "Compare medical aid for 2 adults and 2-3 children.",
        "Compare medical aid for 2 adults and between 2 and 3 children.",
        "Compare medical aid for about 2 adults and around 2 children.",
      ]) {
        const stated = statedDetailsFromText(text);
        assert.equal(stated.children, undefined, text);
      }
      assert.equal(
        statedDetailsFromText("Compare medical aid for about 2 adults and around 2 children.")
          .adults,
        undefined,
      );
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for 2 adults and 2-3 children."),
        ["children", "childAges"],
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid not for 2 children, just 1 child, for 2 adults.")
          .children,
        1,
      );
    },
  ],
  [
    "child ages in words, are-phrasing and twins; months are not years",
    () => {
      assert.deepEqual(
        statedDetailsFromText("Compare medical aid for 2 adults. My children are 7 and 9.")
          .childAges,
        [7, 9],
      );
      assert.deepEqual(
        statedDetailsFromText(
          "Compare medical aid for 2 adults and 2 children aged seven and nine.",
        ).childAges,
        [7, 9],
      );
      assert.deepEqual(
        statedDetailsFromText("Compare medical aid for 2 adults and 1 child aged eight.").childAges,
        [8],
      );
      const twins = statedDetailsFromText("Compare medical aid for 2 adults and twins aged 6.");
      assert.equal(twins.children, 2);
      assert.deepEqual(twins.childAges, [6, 6]);
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and twins aged 6 months.")
          .childAges,
        undefined,
      );
      assert.equal(
        statedDetailsFromText(
          "Compare medical aid for 2 adults and 2 children aged 7 and 9 months.",
        ).childAges,
        undefined,
      );
      // A corrected list supersedes the one it replaces.
      assert.deepEqual(
        statedDetailsFromText(
          "Compare medical aid for 2 adults and 2 children aged 9 and 11, actually aged 7 and 9.",
        ).childAges,
        [7, 9],
      );
    },
  ],
  [
    "household phrasing infers the missing side of the count, never both",
    () => {
      assert.equal(
        statedDetailsFromText("Compare medical aid for me, my wife and 2 kids in Gauteng.").adults,
        2,
      );
      assert.equal(
        statedDetailsFromText(
          "Compare medical aid for me, my wife and my mother, 2 kids in Gauteng.",
        ).adults,
        undefined,
      );
      const solo = statedDetailsFromText("Compare medical aid for our family of four.");
      assert.equal(solo.adults, undefined);
      assert.equal(solo.children, undefined);

      const withKids = statedDetailsFromText(
        "Compare medical aid for our family of four, children aged 7 and 9.",
      );
      assert.equal(withKids.children, 2);
      assert.deepEqual(withKids.childAges, [7, 9]);
      assert.equal(withKids.adults, 2);

      const withAdults = statedDetailsFromText(
        "Compare medical aid for 2 adults, our family of four.",
      );
      assert.equal(withAdults.children, 2);
    },
  ],
  [
    "an ordinal child raises the count past a shorter age list",
    () => {
      const stated = statedDetailsFromText(
        "Compare medical aid for 2 adults and 2 children aged 7 and 9 and a third child.",
      );
      assert.equal(stated.children, 3);
      assert.equal(stated.childAges, undefined);
    },
  ],
  [
    "birth dates in prose and slash forms are read when labelled",
    () => {
      for (const text of [
        "Car insurance for my car worth R300 000, born on 15 May 1990.",
        "Car insurance for my car worth R300 000, date of birth 15/05/1990.",
        "Car insurance for my car worth R300 000, born May 15, 1990.",
      ]) {
        assert.equal(statedDetailsFromText(text).dateOfBirth, "1990-05-15", text);
        assert.deepEqual(missingRequiredDetails(text), [], text);
      }
    },
  ],
  [
    "prior cover years are read in either word order",
    () => {
      assert.equal(
        statedDetailsFromText(
          "Compare medical aid for 2 adults, no children, I have had medical scheme cover for 12 years.",
        ).creditableCoverYears,
        12,
      );
      assert.equal(
        statedDetailsFromText(
          "Compare medical aid for 2 adults, no children, 12 years' medical scheme cover.",
        ).creditableCoverYears,
        12,
      );
    },
  ],
  [
    "typed words win over the appended profile line, which fills the gaps",
    () => {
      const stated = statedDetailsFromText(
        "Now just me, compare medical aid.\n\nProfile: 3 adults, 2 child dependants.",
      );
      assert.equal(stated.adults, 1);
      assert.equal(stated.children, 2);
    },
  ],
  [
    "conversation evidence carries counts forward and supersedes them",
    () => {
      const first = "Compare medical aid for 2 adults and 2 children aged 7 and 9.";
      const second = "Compare medical aid again with 3 children.";
      const merged = mergeStatedDetails([first, second]);
      assert.equal(merged.children, 3);
      assert.equal(merged.adults, 2);
      // The two listed ages no longer cover three children.
      assert.equal(merged.childAges, undefined);
      assert.deepEqual(missingRequiredDetails(second, [first, second]), ["childAges"]);
      assert.deepEqual(missingRequiredDetails(second), ["childAges", "adults"]);
    },
  ],
  [
    "a conceptual question mentioning counts asks for nothing",
    () => {
      assert.deepEqual(
        missingRequiredDetails("Explain how medical aid works for 2 adults and 2 children."),
        [],
      );
      assert.deepEqual(
        missingRequiredDetails("Explain the cost of medical aid for 2 adults and 2 children."),
        ["childAges"],
      );
      assert.equal(isConceptualOnly("Explain how medical aid works for 2 adults."), true);
      assert.equal(isConceptualOnly("Compare medical aid for 2 adults."), false);
      assert.equal(isConceptualOnly("What would medical aid cost for 2 adults?"), false);
    },
  ],
  [
    "declining only the optional ages step can still price",
    () => {
      const decline = "I cannot share those details. Answer generally and do not price anything.";
      assert.equal(
        canPriceDespiteDecline(["Compare medical aid for 2 adults and 2 children.", decline]),
        true,
      );
      assert.equal(canPriceDespiteDecline(["Compare medical aid for my family.", decline]), false);
      assert.equal(canPriceDespiteDecline(["Personal loan for R50 000", decline]), false);
      assert.equal(
        canPriceDespiteDecline([
          "Compare medical aid and car cover for 2 adults and 2 children aged 7 and 9, car worth R250 000",
          decline,
        ]),
        false,
      );
    },
  ],
  [
    "mentioned products route only the ask, never context or generic cover",
    () => {
      assert.deepEqual(
        toolsForText(
          "Compare medical aid for 2 adults, no children, medical scheme cover for 12 years.",
        ),
        ["searchMedicalPlans"],
      );
      assert.deepEqual(
        missingRequiredDetails(
          "Compare medical aid for 2 adults, no children, medical scheme cover for 12 years.",
        ),
        [],
      );
      assert.deepEqual(
        toolsForText("Contents cover for household goods worth R180 000, I am 35 years old."),
        ["searchInsuranceQuotes"],
      );
      assert.deepEqual(
        missingRequiredDetails(
          "Contents cover for household goods worth R180 000, I am 35 years old.",
        ),
        [],
      );
      assert.deepEqual(
        toolsForText(
          "Life cover of R1 million for a 38 year old, I have medical scheme cover since 2015.",
        ),
        ["searchInsuranceQuotes"],
      );
      assert.deepEqual(
        toolsForText(
          "I have medical scheme cover since 2015 and want life cover of R1 million, I am 40 years old.",
        ),
        ["searchInsuranceQuotes"],
      );
      assert.ok(
        toolsForText("Compare my household: medical aid, car and a loan").includes("planHousehold"),
      );
    },
  ],
  [
    "a scenario ask without counts is gated like a medical ask",
    () => {
      assert.deepEqual(
        toolsForText("What would a GP visit cost out of pocket on Bonitas BonStart Plus?"),
        ["searchMedicalPlans"],
      );
      assert.deepEqual(
        missingRequiredDetails(
          "What would a GP visit cost out of pocket on Bonitas BonStart Plus?",
        ),
        ["children", "childAges", "adults"],
      );
      assert.deepEqual(
        missingRequiredDetails(
          "What would a GP visit cost out of pocket on Bonitas? We have 2 adults and 1 child.",
        ),
        ["childAges"],
      );
    },
  ],
  [
    "zulu, xhosa and sesotho nouns read counts stated before them",
    () => {
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and 2 izingane.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and 2 abantwana.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and 2 bana.").children,
        2,
      );
      // Agreeing post-noun forms read their numeral, never a neighbour's.
      assert.equal(
        statedDetailsFromText("Compare medical aid for 3 adults and izingane ezimbili.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and abantwana abathathu.").children,
        3,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and bana ba bane.").children,
        4,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for abantu ababili and izingane ezimbili.")
          .adults,
        2,
      );
    },
  ],
  [
    "tsonga, venda, sepedi, setswana and siswati nouns and concords read",
    () => {
      for (const noun of ["vana", "vhana", "tingane"]) {
        assert.equal(
          statedDetailsFromText(`Compare medical aid for 2 adults and 2 ${noun}.`).children,
          2,
          noun,
        );
      }
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 badzala and 2 children aged 7 and 9.")
          .adults,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and bana ba batharo.").children,
        3,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and bana ba bathano.").children,
        5,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and vana va vambiri.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and mbili vana.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and mbirhi vana.").children,
        2,
      );
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and bana ba batshela.").children,
        6,
      );
    },
  ],
  [
    "family totals with people, separators, triplets and decimal ages",
    () => {
      const family = statedDetailsFromText(
        "Compare medical aid for our family of 4 people, children aged 7 and 9.",
      );
      assert.equal(family.children, 2);
      assert.deepEqual(family.childAges, [7, 9]);
      assert.equal(family.adults, 2);

      assert.deepEqual(
        statedDetailsFromText("Compare medical aid for 2 adults and 2 children aged 7 & 9.")
          .childAges,
        [7, 9],
      );
      assert.deepEqual(
        statedDetailsFromText("Compare medical aid for 2 adults and 2 children, ages: 7; 9.")
          .childAges,
        [7, 9],
      );
      const triplets = statedDetailsFromText(
        "Compare medical aid for 2 adults and triplets aged 6.",
      );
      assert.equal(triplets.children, 3);
      assert.deepEqual(triplets.childAges, [6, 6, 6]);
      assert.equal(
        statedDetailsFromText("Compare medical aid for 2 adults and 1 child aged 2.5 years.")
          .childAges,
        undefined,
      );
    },
  ],
  [
    "born in a year alone states no exact birth date; dotted and turned forms read",
    () => {
      const yearOnly = statedDetailsFromText(
        "Car insurance for my car worth R300 000, born in 1990.",
      );
      assert.equal(yearOnly.dateOfBirth, undefined);
      assert.deepEqual(
        missingRequiredDetails("Car insurance for my car worth R300 000, born in 1990."),
        ["dateOfBirth"],
      );
      assert.equal(
        statedDetailsFromText("Car insurance for my car worth R300 000, D.O.B. 15/05/1990.")
          .dateOfBirth,
        "1990-05-15",
      );
      assert.equal(
        statedDetailsFromText("Car insurance for my car worth R300 000, I turned 40 last month.")
          .ageYears,
        40,
      );
    },
  ],
  [
    "spouse phrasings infer two adults, with guards",
    () => {
      for (const text of [
        "Compare medical aid for myself and my partner, 2 kids in Gauteng.",
        "Compare medical aid for a couple with 2 kids in Gauteng.",
        "Compare medical aid for the two of us and our 2 children.",
      ]) {
        assert.equal(statedDetailsFromText(text).adults, 2, text);
      }
      const coupleOf = statedDetailsFromText("Compare medical aid for a couple of kids, 2 adults.");
      assert.equal(coupleOf.children, undefined);
    },
  ],
  [
    "an over-age dependant is reclassified as an adult, not asked for an age",
    () => {
      const grown = statedDetailsFromText("Compare medical aid for 2 adults and 1 child aged 35.");
      assert.equal(grown.children, 0);
      assert.equal(grown.adults, 3);
      assert.equal(grown.childAges, undefined);
      const solo = statedDetailsFromText("Compare medical aid for my child aged 35.");
      assert.equal(solo.children, 0);
      assert.equal(solo.adults, 2);
    },
  ],
  [
    "households beyond the priced range are refused, not intake-looped",
    () => {
      assert.equal(
        householdBeyondPricingRange(
          "Compare medical aid for 8 adults and 2 children aged 7 and 9.",
        ),
        true,
      );
      assert.equal(
        cannotBePricedWithTools("Compare medical aid for 8 adults and 2 children aged 7 and 9."),
        true,
      );
      assert.equal(
        householdBeyondPricingRange("Compare medical aid for 2 adults and 11 children."),
        true,
      );
      assert.equal(
        cannotBePricedWithTools("Compare medical aid for 2 adults and 2 children in Gauteng."),
        false,
      );
    },
  ],
  [
    "afrikaans counts, ages and products read like english ones",
    () => {
      const stated = statedDetailsFromText(
        "Vergelyk mediese fonds vir twee volwassenes en twee kinders in Gauteng.",
      );
      assert.equal(stated.adults, 2);
      assert.equal(stated.children, 2);
      assert.deepEqual(
        missingRequiredDetails(
          "Vergelyk mediese fonds vir twee volwassenes en twee kinders in Gauteng.",
        ),
        ["childAges"],
      );
      assert.deepEqual(
        statedDetailsFromText(
          "Vergelyk mediese fonds vir 2 volwassenes en 2 kinders ouderdomme 7 en 9.",
        ).childAges,
        [7, 9],
      );
      assert.deepEqual(toolsForText("Persoonlike lening van R50 000 oor 36 maande"), [
        "calculateCreditOptions",
      ]);
    },
  ],
  [
    "cover since a year derives creditable years only with a stated age",
    () => {
      const thisYear = new Date().getFullYear();
      assert.equal(
        statedDetailsFromText(
          `Compare medical aid for 2 adults, no children, on medical scheme cover since ${thisYear - 12}, I am 40 years old.`,
        ).creditableCoverYears,
        12,
      );
      assert.equal(
        statedDetailsFromText(
          `Compare medical aid for 2 adults, no children, on medical scheme cover since ${thisYear - 12}, I am 25 years old.`,
        ).creditableCoverYears,
        4,
      );
      assert.equal(
        statedDetailsFromText(
          `Compare medical aid for 2 adults, no children, on medical scheme cover since ${thisYear - 12}.`,
        ).creditableCoverYears,
        undefined,
      );
    },
  ],
  [
    "a past hypothetical does not carry into later turns; the current one prices",
    () => {
      const hypothetical = "What if we had 3 children? Compare medical aid for 2 adults.";
      const real = "Compare medical aid for 2 adults and 2 children aged 7 and 9.";
      assert.equal(isCounterfactualText(hypothetical), true);
      assert.equal(isCounterfactualText(real), false);
      assert.equal(mergeStatedDetails([hypothetical, real]).children, 2);
      assert.equal(mergeStatedDetails([real, hypothetical]).children, 3);
    },
  ],
  [
    "a hypothetical that asks for a change prices its own turn as a delta",
    () => {
      const first = "Compare medical aid for 2 adults and 2 children in Gauteng.";
      const details = "2 adults · 2 children · Children's ages 5, 8 · Province Gauteng";
      const oneMoreAdult = "What if I add one more adult?";
      const oneMoreChild = "What if I add one more child?";
      const oneLessAdult = "What if I had one less adult?";
      assert.equal(counterfactualDelta(oneMoreAdult)?.adults, 1);
      assert.equal(counterfactualDelta(oneMoreChild)?.children, 1);
      assert.equal(counterfactualDelta(oneLessAdult)?.adults, -1);
      assert.equal(
        mergeStatedDetails([first, details, oneMoreAdult]).adults,
        3,
        "one more adult adds one to the household",
      );
      const mergedAdults = mergeStatedDetails([first, details, oneMoreAdult]);
      assert.deepEqual(mergedAdults.childAges, [5, 8], "ages carry over when only adults change");
      const mergedChildren = mergeStatedDetails([first, details, oneMoreChild]);
      assert.equal(mergedChildren.children, 3);
      assert.equal(mergedChildren.childAges, undefined, "added children have no ages");
      const mergedLess = mergeStatedDetails([first, details, oneLessAdult]);
      assert.equal(mergedLess.adults, 1);
      // An earlier hypothetical still drops away for later turns.
      assert.equal(
        mergeStatedDetails([first, details, oneMoreAdult, "Now show me the monthly cost"]).adults,
        2,
      );
    },
  ],
  [
    "a counterfactual with no household state cannot invent one",
    () => {
      const merged = mergeStatedDetails(["What if I add one more adult?"]);
      assert.equal(merged.adults, undefined);
      assert.equal(
        missingRequiredDetails("What if I add one more adult?", ["What if I add one more adult?"])
          .length,
        0,
      );
    },
  ],
  [
    "a submitted turn that skipped a required field re-asks only that field",
    () => {
      const loanAsk = "Personal loan for R50 000";
      const loanSubmitted = composeDetailsMessage({ loanAmount: 50000 });
      assert.deepEqual(missingRequiredDetails(loanSubmitted, [loanAsk, loanSubmitted]), [
        "loanTerm",
      ]);

      const medAsk = "Compare medical aid for 2 adults and 2 children in Gauteng.";
      const medSubmitted = composeDetailsMessage({ adults: 2, children: 2, province: "Gauteng" });
      assert.deepEqual(missingRequiredDetails(medSubmitted, [medAsk, medSubmitted]), []);

      const carAsk = "Car insurance for my car, I am 40 years old";
      const carSubmitted = composeDetailsMessage({ dateOfBirth: "1986-01-15" });
      assert.deepEqual(missingRequiredDetails(carSubmitted, [carAsk, carSubmitted]), [
        "sumInsured",
      ]);
    },
  ],
  [
    "extraction never throws and never exceeds priced ranges (fuzz)",
    () => {
      const fragments = fc.constantFrom(
        "adults",
        "children",
        "medical aid",
        "aged",
        "7",
        "9",
        "35",
        "2",
        "about",
        "family of four",
        "children aged",
        "R300 000",
        "Gauteng",
        "not",
        "between",
        "and",
        ",",
        ".",
        "kids",
        "twins aged 6",
        "born",
        "1990-05-15",
        "single",
        "adult dependants",
        "children: none",
        "third child",
      );
      fc.assert(
        fc.property(fc.array(fragments, { minLength: 1, maxLength: 14 }), (parts) => {
          const stated = statedDetailsFromText(parts.join(" "));
          if (stated.adults !== undefined && (stated.adults < 1 || stated.adults > 6)) return false;
          if (stated.children !== undefined && (stated.children < 0 || stated.children > 10))
            return false;
          if (stated.childAges?.some((age) => age < 0 || age > 30)) return false;
          return true;
        }),
        { numRuns: 250 },
      );
    },
  ],
  [
    "extraction round-trips generated household prompts by grammar (property)",
    () => {
      const WORDS = ["zero", "one", "two", "three", "four", "five", "six"];
      fc.assert(
        fc.property(
          fc.record({
            adults: fc.integer({ min: 1, max: 6 }),
            children: fc.integer({ min: 0, max: 6 }),
            words: fc.boolean(),
            hedge: fc.boolean(),
          }),
          ({ adults, children, words, hedge }) => {
            const num = (n) => (words ? WORDS[n] : `${n}`);
            const ages = Array.from({ length: children }, (_, index) => 3 + index * 2);
            const ageText = children > 0 ? `, children aged ${ages.join(" and ")}` : "";
            const text = `Compare medical aid for ${hedge ? "about " : ""}${num(adults)} adults and ${num(children)} children${ageText}.`;
            const stated = statedDetailsFromText(text);
            if (hedge) return stated.adults === undefined;
            return (
              stated.adults === adults &&
              stated.children === children &&
              (children === 0 || JSON.stringify(stated.childAges) === JSON.stringify(ages))
            );
          },
        ),
        { numRuns: 120 },
      );
    },
  ],
  [
    "extraction round-trips age styles, grown dependants and profile segments (property)",
    () => {
      const AGE_WORDS = { 3: "three", 5: "five", 7: "seven", 9: "nine" };
      fc.assert(
        fc.property(
          fc.record({
            adults: fc.integer({ min: 1, max: 5 }),
            children: fc.integer({ min: 1, max: 4 }),
            style: fc.constantFrom("digits", "words", "ampersand"),
            grown: fc.boolean(),
            profile: fc.boolean(),
          }),
          ({ adults, children, style, grown, profile }) => {
            const baseAges = [3, 5, 7, 9].slice(0, children);
            const effectiveGrown = grown && style !== "words";
            const ages = effectiveGrown ? [...baseAges.slice(0, -1), 35] : baseAges;
            const sep = style === "ampersand" ? " & " : " and ";
            const ageText = ages
              .map((age) => (style === "words" ? AGE_WORDS[age] : `${age}`))
              .join(sep);
            const text =
              `Compare medical aid for ${adults} adults and ${children} children aged ${ageText}.` +
              (profile ? "\n\nProfile: 3 adults, 1 child dependants." : "");
            const stated = statedDetailsFromText(text);
            const expectedChildren = children - (effectiveGrown ? 1 : 0);
            const expectedAges = effectiveGrown ? baseAges.slice(0, -1) : baseAges;
            return (
              stated.adults === adults + (effectiveGrown ? 1 : 0) &&
              stated.children === expectedChildren &&
              (expectedAges.length === 0 ||
                JSON.stringify(stated.childAges) === JSON.stringify(expectedAges))
            );
          },
        ),
        { numRuns: 120 },
      );
    },
  ],
  [
    "extraction handles corrections, hypotheticals and mixed languages (property)",
    () => {
      const AF_WORDS = ["geen", "een", "twee", "drie", "vier", "vyf"];
      const ZU_ADULTS = { 2: "abantu ababili", 3: "abantu abathathu", 4: "abantu abane" };
      const ZU_KIDS = { 2: "izingane ezimbili", 3: "izingane ezintathu", 4: "izingane ezine" };
      fc.assert(
        fc.property(
          fc.record({
            adults: fc.integer({ min: 1, max: 4 }),
            children: fc.integer({ min: 0, max: 4 }),
            corrected: fc.integer({ min: 0, max: 4 }),
            mode: fc.constantFrom("plain", "hypothetical", "correction"),
            lang: fc.constantFrom("en", "af", "zu"),
          }),
          ({ adults, children, corrected, mode, lang }) => {
            const ages = [3, 5, 7, 9].slice(0, children);
            let text;
            if (lang === "zu") {
              // Post-noun forms are only asserted where the paradigm is used.
              if (adults < 2 || children < 2) return true;
              text = `Qhathanisa usizo lwezokwelapha ${ZU_ADULTS[adults]} kanye ${ZU_KIDS[children]}.`;
            } else if (lang === "af") {
              const ageText = children > 0 ? ` met ouderdomme ${ages.join(" en ")}` : "";
              text = `Vergelyk mediese fonds vir ${AF_WORDS[adults]} volwassenes en ${AF_WORDS[children]} kinders${ageText}.`;
            } else {
              const ageText = children > 0 ? ` aged ${ages.join(" and ")}` : "";
              text = `Compare medical aid for ${adults} adults and ${children} children${ageText}.`;
            }
            if (mode === "hypothetical") text = `What if we had a third child? ${text}`;
            if (mode === "correction") text = `${text} Actually ${corrected} children.`;

            let expectedChildren = children;
            // The Zulu template states counts only; its ages are asked for.
            let expectedAges = lang === "zu" || children === 0 ? undefined : ages;
            if (mode === "hypothetical" && expectedChildren < 3) {
              expectedChildren = 3;
              expectedAges = undefined;
            }
            if (mode === "correction") {
              expectedChildren = corrected;
              expectedAges =
                corrected === children && children > 0 && lang !== "zu" ? ages : undefined;
            }
            const stated = statedDetailsFromText(text);
            return (
              stated.adults === adults &&
              stated.children === expectedChildren &&
              JSON.stringify(stated.childAges) === JSON.stringify(expectedAges)
            );
          },
        ),
        { numRuns: 150 },
      );
    },
  ],
  [
    "extraction round-trips generated households and never exceeds priced ranges",
    () => {
      for (const adults of [1, 2, 3, 6]) {
        for (const children of [0, 1, 2, 5, 10]) {
          const ages = Array.from({ length: children }, (_, index) => 3 + index * 2);
          const ageText = children > 0 ? `, children aged ${ages.join(" and ")}` : "";
          const stated = statedDetailsFromText(
            `Compare medical aid for ${adults} adults and ${children} children${ageText}.`,
          );
          assert.equal(stated.adults, adults);
          assert.equal(stated.children, children);
          if (children > 0) assert.deepEqual(stated.childAges, ages);
        }
      }
      for (const text of [
        "Compare medical aid for 2 adults and 2 children in Gauteng.",
        "Compare medical aid for our family of four, children aged 7 and 9.",
        "Compare medical aid for 2 adults and 1 child aged 35.",
        "Vergelyk mediese fonds vir twee volwassenes en twee kinders in Gauteng.",
      ]) {
        const stated = statedDetailsFromText(text);
        if (stated.adults !== undefined) assert.ok(stated.adults >= 1 && stated.adults <= 6, text);
        if (stated.children !== undefined)
          assert.ok(stated.children >= 0 && stated.children <= 10, text);
        for (const age of stated.childAges ?? []) assert.ok(age >= 0 && age <= 30, text);
      }
    },
  ],
  [
    "one adult still asks for the child count",
    () => {
      assert.deepEqual(missingRequiredDetails("Compare medical aid for 1 adult."), [
        "children",
        "childAges",
      ]);
    },
  ],
  [
    "a stated adult and no children need nothing more",
    () => {
      assert.deepEqual(
        missingRequiredDetails("Compare medical aid for 1 adult with no children."),
        [],
      );
    },
  ],
  [
    "a conceptual hospital plan question is not a pricing request",
    () => {
      assert.deepEqual(missingRequiredDetails("What is a hospital plan?"), []);
    },
  ],
  [
    "a conceptual hospital cover question asks nothing",
    () => {
      assert.deepEqual(missingRequiredDetails("What is hospital cover?"), []);
    },
  ],
  [
    "a family hospital-cover question asks for the medical fields",
    () => {
      assert.deepEqual(missingRequiredDetails("Compare hospital cover for my family"), [
        "children",
        "childAges",
        "adults",
      ]);
    },
  ],
  [
    "car insurance asks for age and sum insured",
    () => {
      assert.deepEqual(missingRequiredDetails("Car insurance for my car"), [
        "dateOfBirth",
        "sumInsured",
      ]);
    },
  ],
  [
    "a loan amount still needs a term",
    () => {
      assert.deepEqual(missingRequiredDetails("Personal loan for R50 000"), ["loanTerm"]);
    },
  ],
  [
    "a car loan uses the dedicated quote check",
    () => {
      assert.deepEqual(toolsForText("Car loan for a R300 000 car"), []);
    },
  ],
  [
    "a submitted car-loan term is not re-asked",
    () => {
      const ask = "Car loan for a R300 000 car";
      const submitted =
        "Details from the intake card:\n- principalZar: R300 000\n- termMonths: 60\nUse these values when calling the tools. Income is a budget ceiling, not a premium.";
      assert.deepEqual(missingRequiredDetails(submitted, [ask, submitted]), []);
    },
  ],
  [
    "every submitted intake-card field is known and not re-asked",
    () => {
      const ask = "Personal loan for R50 000";
      const submitted =
        "Details from the intake card:\n- monthlyIncomeZar: R25 000 -> maxMonthlyBudgetZar: R5 000 (budget ceiling only, never a premium)\n- chronicMonthlyZar: R800\n- province: Gauteng (network note only, no rate change)\n- selfEmployed: yes (affordability caveat only)\n- sumInsuredZar: R350 000\n- principalZar: R300 000\n- termMonths: 60\n- balanceZar: R12 000\n- monthlyPaymentZar: R1 500\n- desiredLimitZar: R20 000\nUse these values when calling the tools. Income is a budget ceiling, not a premium.";
      assert.deepEqual(missingRequiredDetails(submitted, [ask, submitted]), []);
    },
  ],
  [
    "a submitted small chronic spend is still known",
    () => {
      const submitted =
        "Details from the intake card:\n- chronicMonthlyZar: R800\nUse these values when calling the tools. Income is a budget ceiling, not a premium.";
      assert.deepEqual(missingRequiredDetails(submitted, [submitted]), []);
    },
  ],
  [
    "a declined-details message is not a pricing request",
    () => {
      assert.deepEqual(
        missingRequiredDetails(
          "I'd rather not share my details, just explain medical aid generally",
        ),
        [],
      );
    },
  ],
  [
    "a declined-details turn is recognised and cannot be priced",
    () => {
      assert.equal(
        declinedDetails(
          "I cannot share those details. Answer generally and do not price anything.",
        ),
        true,
      );
      assert.equal(declinedDetails("Compare medical aid for my family"), false);
    },
  ],
  [
    "a hospital network question is not priced with a guessed age",
    () => {
      assert.equal(
        cannotBePricedWithTools("Which hospitals are covered by Bonitas BonStart Plus?"),
        true,
      );
      assert.equal(cannotBePricedWithTools("What is a hospital plan?"), false);
      assert.equal(cannotBePricedWithTools("Compare medical aid for my family"), false);
      assert.equal(
        cannotBePricedWithTools("Which hospitals are in the network for Bonitas?"),
        true,
      );
      // The submitted province line says "network note only": never a refusal.
      assert.equal(
        cannotBePricedWithTools(composeDetailsMessage({ province: "Gauteng", children: 2 })),
        false,
      );
    },
  ],
  [
    "a live rate card and a cross-category rank are refused",
    () => {
      assert.equal(cannotBePricedWithTools("Is this premium the live rate card today?"), true);
      assert.equal(
        cannotBePricedWithTools(
          "Rank everything by value, medical aid against car cover against the loan",
        ),
        true,
      );
    },
  ],
  [
    "a profile line supplies the child count, not the adult count or ages",
    () => {
      assert.deepEqual(
        missingRequiredDetails(
          "Compare medical aid for my family.\n\nProfile: date of birth 1990-05-10, 2 child dependants.",
        ),
        ["childAges", "adults"],
      );
    },
  ],
  [
    "a budget never stands in for the dependant counts",
    () => {
      assert.deepEqual(missingRequiredDetails("Compare medical aid. Budget R3 500 a month."), [
        "children",
        "childAges",
        "adults",
      ]);
    },
  ],
  [
    "the composed message uses the derived age",
    () => {
      const dob = yearsAgo(30);
      const message = composeDetailsMessage({ dateOfBirth: dob });
      assert.ok(message.includes(`ageYears: ${ageFromDateOfBirth(dob)}`), message);
      assert.ok(message.includes(`date of birth ${dob}`), message);
    },
  ],
  [
    "income is a budget ceiling, never a premium",
    () => {
      const message = composeDetailsMessage({ monthlyIncome: 10_000 });
      const incomeLines = message.split("\n").filter((line) => line.includes("monthlyIncomeZar"));
      assert.equal(incomeLines.length, 1);
      assert.ok(
        incomeLines[0].includes(`maxMonthlyBudgetZar: ${formatZar(3_000)}`),
        incomeLines[0],
      );
      assert.match(incomeLines[0], /budget ceiling/);
      assert.match(incomeLines[0], /never a premium/);
      const withoutCaveat = incomeLines[0].replace(/never a premium/g, "").toLowerCase();
      assert.ok(!withoutCaveat.includes("premium"), "income must not be labelled a premium");
    },
  ],
  [
    "the composed message names the tool inputs",
    () => {
      const message = composeDetailsMessage({
        children: 2,
        chronicSpend: 800,
        province: "Gauteng",
        selfEmployed: true,
        sumInsured: 250_000,
        loanAmount: 50_000,
        loanTerm: 24,
      });
      for (const token of [
        "children: 2",
        `chronicMonthlyZar: ${formatZar(800)}`,
        "province: Gauteng",
        "selfEmployed: yes",
        `sumInsuredZar: ${formatZar(250_000)}`,
        `principalZar: ${formatZar(50_000)}`,
        "termMonths: 24",
      ]) {
        assert.ok(message.includes(token), `missing ${token}`);
      }
    },
  ],
  [
    "an empty intake composes a plain placeholder",
    () => {
      assert.equal(composeDetailsMessage({}), "No details collected yet.");
    },
  ],
  [
    "suggested budget is a rounded share of income",
    () => {
      assert.equal(suggestedMonthlyBudgetZar(10_000), 3_000);
      assert.equal(suggestedMonthlyBudgetZar(1_000), 300);
      assert.equal(suggestedMonthlyBudgetZar(1_234), 400);
      assert.equal(suggestedMonthlyBudgetZar(1_499), 400);
      assert.equal(suggestedMonthlyBudgetZar(1_500), 500);
      for (const income of [1_234, 4_321, 9_999]) {
        assert.equal(suggestedMonthlyBudgetZar(income) % 100, 0);
      }
    },
  ],
  [
    "suggested budget is zero without income",
    () => {
      assert.equal(suggestedMonthlyBudgetZar(0), 0);
      assert.equal(suggestedMonthlyBudgetZar(-1_000), 0);
      assert.equal(suggestedMonthlyBudgetZar(Number.NaN), 0);
      assert.equal(suggestedMonthlyBudgetZar(Number.POSITIVE_INFINITY), 0);
    },
  ],
  [
    "every field id has a matching definition",
    () => {
      assert.deepEqual(Object.keys(FIELDS).sort(), [...FIELD_IDS].sort());
      for (const id of FIELD_IDS) assert.equal(FIELDS[id].id, id);
    },
  ],
  [
    "every profile key is a real profile field or null",
    () => {
      for (const field of Object.values(FIELDS)) {
        if (field.profileKey === null) continue;
        assert.ok(
          field.profileKey in DEFAULT_PROFILE,
          `${field.id}: ${field.profileKey} is not a Profile key`,
        );
      }
    },
  ],
  [
    "required inputs are read from the tool schemas",
    () => {
      assert.deepEqual(requiredInputs("searchMedicalPlans"), ["children"]);
      // ageYears is optional in the schema (phone cover does not price on
      // age); the gate still requires a date of birth for every other
      // insurance product — see missingFields.
      assert.deepEqual(requiredInputs("searchInsuranceQuotes"), ["product", "sumInsuredZar"]);
      assert.deepEqual(requiredInputs("calculateCreditOptions"), ["principalZar", "termMonths"]);
    },
  ],
  [
    "every required input is collectable or explicitly prose-only",
    () => {
      // A required input with no intake control must be declared here, so a new
      // schema field cannot silently skip the form.
      const PROSE_ONLY = new Set(["product"]);
      for (const tool of [
        "searchMedicalPlans",
        "searchInsuranceQuotes",
        "calculateCreditOptions",
        "planMedicalYear",
        "planHousehold",
      ]) {
        for (const requirement of requirementsForTools([tool])) {
          assert.ok(
            requirement.field !== null || PROSE_ONLY.has(requirement.input),
            `${tool}: ${requirement.input} has no intake field and is not declared prose-only`,
          );
        }
      }
    },
  ],
  [
    "every provider in the rate tables has exactly one rule",
    () => {
      const expected = new Set([
        ...MEDICAL_PLANS.map((plan) => plan.scheme),
        ...INSURANCE_PLANS.map((plan) => plan.provider),
        ...PERSONAL_INSURANCE_PLANS.map((plan) => plan.provider),
        ...CREDIT_OFFERS.map((offer) => offer.lender),
        ...HOME_LOAN_OFFERS.map((offer) => offer.lender),
        ...CREDIT_CARD_OFFERS.map((offer) => offer.issuer),
      ]);
      assert.deepEqual(
        PROVIDERS.filter((rule) => !rule.tools.length).map((rule) => rule.name),
        ["GoTyme", "Absa"],
      );
      const names = PROVIDERS.filter((rule) => rule.tools.length).map((rule) => rule.name);
      assert.equal(new Set(names).size, names.length, "a provider has two rules");
      assert.deepEqual(new Set(names), expected);
    },
  ],
  [
    "the requirements follow the tool the words point at",
    () => {
      assert.deepEqual(toolsForText("Compare car cover for my car"), ["searchInsuranceQuotes"]);
      assert.deepEqual(toolsForText("Personal loan for R50 000"), ["calculateCreditOptions"]);
      assert.deepEqual(toolsForText("Compare medical aid for my family"), ["searchMedicalPlans"]);
      assert.deepEqual(toolsForText("What is a hospital plan?"), ["searchMedicalPlans"]);
      // Specific products win their spans over generic loan/insurance words.
      // Wanting a card searches by limit; owing a balance takes the payoff tool.
      assert.deepEqual(toolsForText("Compare credit cards with low fees"), ["searchCreditCards"]);
      assert.deepEqual(toolsForText("I want a credit card for R5 000"), ["searchCreditCards"]);
      assert.deepEqual(toolsForText("I owe R25 000 on my credit card and can pay R2 500 a month"), [
        "calculateCreditCardOptions",
      ]);
      assert.deepEqual(
        toolsForText("Settle a credit card balance of R40 000 paying R2 500 a month"),
        ["calculateCreditCardOptions"],
      );
      assert.deepEqual(toolsForText("What would a home loan cost?"), ["calculateHomeLoanOptions"]);
      assert.deepEqual(toolsForText("Insurance for my phone"), ["searchInsuranceQuotes"]);
      // Negated products do not route; the affirmed one does.
      assert.deepEqual(toolsForText("I don't want a home loan, just a personal loan"), [
        "calculateCreditOptions",
      ]);
      assert.deepEqual(toolsForText("Not car insurance, phone insurance please"), [
        "searchInsuranceQuotes",
      ]);
      assert.deepEqual(toolsForText("Compare a home loan and a personal loan"), [
        "calculateHomeLoanOptions",
        "calculateCreditOptions",
      ]);
    },
  ],
  [
    "new products ask for their own missing details, never a neighbour's tool",
    () => {
      // Wanting a card needs only the wanted limit; one stated amount is
      // that limit, and no balance or payment is invented for the ask.
      assert.deepEqual(missingRequiredDetails("Compare credit cards"), ["cardLimit"]);
      assert.deepEqual(missingRequiredDetails("I want a credit card for R5 000"), []);
      assert.deepEqual(missingRequiredDetails("Credit card with a R5 000 limit please"), []);
      // A payoff ask keeps its own pair, and a bare amount never counts as
      // the monthly payment: the payment still has to be asked for.
      assert.deepEqual(
        missingRequiredDetails("I owe R5 000 on my credit card and can pay R1 000 a month"),
        [],
      );
      assert.deepEqual(missingRequiredDetails("Credit card balance R5 000"), ["cardPayment"]);
      const home = missingRequiredDetails("Home loan for R2 million over 20 years");
      assert.ok(!home.includes("loanAmount"), "a stated R2 million counts as given");
      assert.deepEqual(missingRequiredDetails("Home loan quotes please"), [
        "loanAmount",
        "loanTerm",
      ]);
      assert.ok(cannotBePricedWithTools("Pet insurance quotes please"));
      assert.deepEqual(missingRequiredDetails("Pet insurance quotes please"), []);
      // Unregistered kinds are refused deterministically, never gated into a
      // neighbouring product's intake form or routed to its engine.
      for (const ask of [
        "Boat insurance for my boat worth R900 000, I am 45 years old",
        "Business insurance for my shop worth R2 million",
        "Cover for my caravan worth R400 000 please",
        "Rent-to-own finance for a fridge for R15 000 over 24 months",
        "Overdraft facility of R20 000 over 12 months",
        "Student loan of R100 000 over 5 years please",
        "Gap cover quotes please",
        "Travel insurance for a holiday worth R500 000",
      ]) {
        assert.deepEqual(toolsForText(ask), [], `no engine routes: ${ask}`);
        assert.ok(cannotBePricedWithTools(ask), `refused whole: ${ask}`);
        assert.deepEqual(missingRequiredDetails(ask), [], `no wasted intake: ${ask}`);
      }
      // Mixed asks price the supported part only: no whole-turn refusal, and
      // the unsupported part adds no intake fields of its own.
      assert.deepEqual(toolsForText("Compare medical aid for my family and boat insurance"), [
        "searchMedicalPlans",
      ]);
      assert.equal(
        cannotBePricedWithTools("Compare medical aid for my family and boat insurance"),
        false,
      );
      assert.deepEqual(
        toolsForText("Car insurance for my car and travel insurance for our holiday"),
        ["searchInsuranceQuotes"],
      );
      assert.ok(
        !missingRequiredDetails(
          "Compare medical aid for 2 adults and 2 children aged 7 and 9, and boat insurance worth R900 000",
        ).includes("dateOfBirth"),
        "the boat part adds no date-of-birth question",
      );
      // Registered phrasings never trip the refusal: adjectives, objects and
      // purpose-agnostic personal loans stay priced.
      for (const ask of [
        "Comprehensive car insurance worth R300 000, I am 40 years old",
        "Car insurance for my Toyota Corolla worth R350 000, I am 41",
        "Life insurance for my wife for R1 million, she is 35 years old",
        "Short term insurance for my car worth R300 000, I am 40 years old",
        "Insurance for my phone worth R12 000",
        "Personal loan for a fridge for R15 000 over 24 months",
        "Loan for a car of R300 000 over 60 months",
        "I want a credit card for R5 000",
        "Explain what boat insurance typically covers",
      ]) {
        assert.equal(cannotBePricedWithTools(ask), false, `still priceable or prose: ${ask}`);
      }
      assert.deepEqual(missingRequiredDetails("Insurance for my phone worth R12 000"), []);
      assert.ok(
        missingRequiredDetails("Car insurance for my car worth R300 000").includes("dateOfBirth"),
        "car insurance still needs a date of birth",
      );
    },
  ],
  [
    "a household comparison asks for the budget the schema requires",
    () => {
      assert.ok(
        missingRequiredDetails("Compare my household: medical aid, car and a loan").includes(
          "monthlyIncome",
        ),
      );
    },
  ],
  [
    "every tool mapping input exists in its tool schema",
    () => {
      for (const field of Object.values(FIELDS)) {
        for (const mapping of field.toolMappings) {
          assert.ok(mapping.input.length > 0, `${field.id}: empty input`);
          assert.ok(mapping.tools.length > 0, `${field.id}: ${mapping.input} names no tool`);
          for (const name of mapping.tools) {
            const schema = TOOL_SCHEMAS[name];
            assert.ok(schema, `${field.id}: unknown tool ${name}`);
            const paths = schemaPaths(schema);
            assert.ok(
              paths.some((path) => path === mapping.input || path.endsWith(`.${mapping.input}`)),
              `${field.id}: ${name} has no ${mapping.input} input`,
            );
          }
        }
      }
    },
  ],
  [
    "a bare insurance ask is gated, not priced or ignored",
    () => {
      // A specific product with no amount/age now asks for those instead of
      // being left un-gated (the old hole let the model invent figures).
      const car = missingRequiredDetails("car insurance");
      assert.ok(car.includes("dateOfBirth"), "car insurance asks for a date of birth");
      assert.ok(car.includes("sumInsured"), "car insurance asks for a sum insured");
      assert.ok(!car.includes("insuranceProduct"), "a named product does not re-ask the type");

      // Generic "insurance" with no product named asks which kind first.
      const generic = missingRequiredDetails("insurance");
      assert.ok(generic.includes("insuranceProduct"), "generic insurance asks which type");

      // "cheap car insurance" is still a pricing request for car, not a picker.
      const cheap = missingRequiredDetails("cheap car insurance");
      assert.ok(!cheap.includes("insuranceProduct"), "cheap car insurance keeps its product");
      assert.ok(cheap.includes("dateOfBirth"));
    },
  ],
  [
    "a submitted intake product is known, so the gate does not re-ask it",
    () => {
      const submitted =
        "Details from the intake card:\n- product: car\n- sumInsuredZar: R200 000\n- ageYears: 35 (date of birth 1990-05-15)\nUse these values when calling the tools.";
      assert.deepEqual(missingRequiredDetails(submitted, ["insurance"]), []);
    },
  ],
  [
    "the transcript shows shared details, never the machine lines that carried them",
    () => {
      const wire = composeDetailsMessage({ dateOfBirth: "1990-03-15", sumInsured: 250000 });
      const shown = userFacingText(wire);
      assert.ok(!shown.includes("sumInsuredZar"), shown);
      assert.ok(!shown.includes("when calling the tools"), shown);
      assert.match(shown, /Age 3\d/);
      assert.match(shown, /R250\s000/, shown);

      const family = userFacingText(composeDetailsMessage({ adults: 2, children: 2 }));
      assert.ok(family.includes("2 adults"), family);
      assert.ok(family.includes("2 children"), family);

      // A typed question keeps its words; the appended Profile line does not show.
      assert.equal(
        userFacingText("Is my hospital covered?\n\nProfile: date of birth 1990-03-15."),
        "Is my hospital covered?",
      );
      assert.equal(userFacingText("Compare car cover."), "Compare car cover.");
    },
  ],
];

describe("intake", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
