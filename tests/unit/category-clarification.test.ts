import { describe, expect, it } from "vitest";
import { composeDetailsMessage, deriveSteps, validateStep, type IntakeAnswers } from "@/lib/intake";
import { parseIntent } from "@/lib/intent";
import { missingRequiredDetails } from "@/lib/requirements";

describe("category clarification", () => {
  it.each([
    "credit",
    "Credit options?",
    "Compare credit products",
    "I need credit",
    "credit\n\nProfile: children 2",
  ])("asks about the product before collecting figures for %s", (ask) => {
    expect(missingRequiredDetails(ask)).toEqual(["creditProduct"]);
  });
  it.each(["loan", "loans", "Compare loans", "Compare loan options", "Can I get a loan?"])(
    "limits %s to loan types",
    (ask) => {
      expect(missingRequiredDetails(ask)).toEqual(["loanProduct"]);
      expect(validateStep("loanProduct", "limit")?.code).toBe("required");
    },
  );
  it("keeps direct, unsupported and explanatory requests out of the picker", () => {
    expect(missingRequiredDetails("Compare home loans")).toEqual(["loanAmount", "loanTerm"]);
    expect(missingRequiredDetails("What is credit?")).toEqual([]);
    expect(missingRequiredDetails("Compare student loans")).toEqual([]);
    expect(
      missingRequiredDetails("Compare medical aid for 2 adults and no children"),
    ).not.toContain("medicalPlanType");
  });
  it("requires credit figures before review and checks the selected product limit", () => {
    for (const field of [
      "cardLimit",
      "cardPayment",
      "cardBalance",
      "loanTerm",
      "loanAmount",
    ] as const) {
      expect(validateStep(field, undefined)?.code).toBe("required");
    }
    expect(validateStep("loanAmount", 850000, { creditProduct: "personal" })?.code).toBe(
      "out_of_range",
    );
    expect(validateStep("loanAmount", 850000, { creditProduct: "home" })).toBeNull();
  });

  const cases: [string, IntakeAnswers, string[], string][] = [
    [
      "loans",
      { loanProduct: "home", loanAmount: 850000, loanTerm: 240 },
      ["loanProduct", "loanAmount", "loanTerm"],
      "calculateHomeLoanOptions",
    ],
    [
      "credit",
      { creditProduct: "personal", loanAmount: 25000, loanTerm: 36 },
      ["creditProduct", "loanAmount", "loanTerm"],
      "calculateCreditOptions",
    ],
    [
      "credit",
      { creditProduct: "limit", cardLimit: 10000 },
      ["creditProduct", "cardLimit"],
      "searchCreditCards",
    ],
    [
      "credit",
      { creditProduct: "payoff", cardBalance: 10000, cardPayment: 1500 },
      ["creditProduct", "cardBalance", "cardPayment"],
      "calculateCreditCardOptions",
    ],
  ];
  it.each(cases)(
    "routes %s with %j through review to the selected engine",
    (ask, answers, steps, tool) => {
      expect(deriveSteps(missingRequiredDetails(ask), answers)).toEqual(steps);
      const details = composeDetailsMessage(answers);
      expect(missingRequiredDetails(details, [ask, details])).toEqual([]);
      expect(parseIntent([ask, details])?.tool).toBe(tool);
    },
  );
  it.each([
    ["hospital", "hospital-only"],
    ["saver", "saver"],
    ["all", undefined],
  ])("applies the %s medical choice even after a previous filter", (medicalPlanType, tier) => {
    const ask = "medical aid";
    const answers = { medicalPlanType, adults: 1, children: 0 };
    expect(deriveSteps(missingRequiredDetails(ask), answers)).toEqual([
      "medicalPlanType",
      "children",
      "adults",
    ]);
    const details = composeDetailsMessage(answers);
    expect(missingRequiredDetails(details, [ask, details])).toEqual([]);
    const intent = parseIntent(["Compare saver medical aid", ask, details]);
    expect(intent?.tool).toBe("searchMedicalPlans");
    expect(intent?.args.tiers).toEqual(tier ? [tier] : undefined);
  });
});
