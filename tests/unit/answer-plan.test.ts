// The deterministic presentation selector. Hard gates keep the existing
// recovery path; explicit scope and named products win; the eligible medical
// default replaces the old GP suggestion. No plan means the caller falls back
// to the checked view, and the reason code stays coarse for telemetry.
import { describe, expect, it } from "vitest";
import { selectAnswerPlan, type AnswerPlanInput } from "@/lib/answer-plan";

const base: AnswerPlanInput = {
  question: null,
  category: "medical",
  offerCount: 3,
  pairResolvable: true,
  verified: true,
  flagEnabled: true,
};

describe("selectAnswerPlan hard gates", () => {
  it("restores the original reply when the view flag is off", () => {
    expect(selectAnswerPlan({ ...base, flagEnabled: false })).toEqual({
      plan: null,
      reason: "flag_off",
    });
  });

  it("keeps the recovery path for pending, halted, blocked and unverified turns", () => {
    expect(selectAnswerPlan({ ...base, pending: true }).reason).toBe("pending_turn");
    expect(selectAnswerPlan({ ...base, halted: true }).reason).toBe("blocked_turn");
    expect(selectAnswerPlan({ ...base, blocked: true }).reason).toBe("blocked_turn");
    expect(selectAnswerPlan({ ...base, verified: false }).reason).toBe("unverified_turn");
  });

  it("rejects a cross-turn reference", () => {
    expect(selectAnswerPlan({ ...base, crossTurnReference: true }).reason).toBe("cross_turn");
  });

  it("lets a direct network question outrank a budget mention", () => {
    expect(selectAnswerPlan({ ...base, question: "Is my hospital covered?" }).reason).toBe(
      "network_question",
    );
    expect(
      selectAnswerPlan({ ...base, question: "Is my hospital covered and can I afford it?" }).reason,
    ).toBe("network_question");
  });

  it("defers non-medical, single-offer and unpairable turns", () => {
    expect(selectAnswerPlan({ ...base, category: "credit" }).reason).toBe("non_medical");
    expect(selectAnswerPlan({ ...base, offerCount: 1 }).reason).toBe("single_offer");
    expect(selectAnswerPlan({ ...base, pairResolvable: false }).reason).toBe("no_eligible_pair");
  });
});

describe("selectAnswerPlan GP pair view", () => {
  it("answers an explicit GP crossover question with the pair plan", () => {
    const result = selectAnswerPlan({
      ...base,
      question: "Can GP visits change which plan costs less?",
      gpOutcome: "tie_then_reversal",
      gpCohort: "known_base_reversal",
    });
    expect(result.reason).toBe("explicit_gp_crossover");
    expect(result.plan).toMatchObject({
      version: 1,
      intent: "compare_gp_switch",
      view: "pair",
      scope: "premium_plus_gp",
      subjects: ["selected", "comparison"],
      adjustment: "gpVisitsPerYear",
      detail: "first_switch",
    });
  });

  it.each([
    "What does the whole year cost?",
    "Compare plans",
    "Do specialist visits change the ranking?",
  ])("keeps the standard view for %s", (question) => {
    expect(selectAnswerPlan({ ...base, question }).plan).toBeNull();
  });

  it("keeps the standard view outside the reversal-only pilot", () => {
    expect(
      selectAnswerPlan({
        ...base,
        question: "Can GP visits change which plan costs less?",
        gpCohort: "complete_known_base",
      }).plan,
    ).toBeNull();
  });

  it("does not let a side-by-side or budget ask take the pair view", () => {
    expect(selectAnswerPlan({ ...base, question: "Show these two side by side" }).reason).toBe(
      "side_by_side",
    );
    expect(selectAnswerPlan({ ...base, question: "Can I afford this?" }).reason).toBe(
      "budget_question",
    );
  });

  it("keeps an ordinary hospital-plan comparison on the standard path", () => {
    const result = selectAnswerPlan({ ...base, question: "Compare hospital-only medical aid" });
    expect(result.plan).toBeNull();
    // A genuine coverage question still takes the fallback path.
    expect(selectAnswerPlan({ ...base, question: "Is my hospital covered?" }).reason).toBe(
      "network_question",
    );
  });
});
describe("selectAnswerPlan budget view", () => {
  it("answers an affordability ask with the budget view when a budget was stated", () => {
    const result = selectAnswerPlan({
      ...base,
      question: "Can I afford this plan?",
      hasBudget: true,
    });
    expect(result.reason).toBe("budget_question");
    expect(result.plan).toMatchObject({
      intent: "budget_check",
      view: "inline",
      subjects: ["selected"],
    });
  });
  it("serves a single non-medical offer against its stated budget", () => {
    const result = selectAnswerPlan({
      ...base,
      category: "credit",
      offerCount: 1,
      pairResolvable: false,
      question: "Is this within my budget?",
      hasBudget: true,
    });
    expect(result.plan?.intent).toBe("budget_check");
  });
  it("keeps the standard view when no budget was stated", () => {
    expect(
      selectAnswerPlan({ ...base, category: "credit", question: "Can I afford this?" }).plan,
    ).toBeNull();
  });
  it("never plans a budget view for an unverified turn", () => {
    expect(
      selectAnswerPlan({
        ...base,
        question: "Can I afford this?",
        hasBudget: true,
        verified: false,
      }).plan,
    ).toBeNull();
  });
});
describe("selectAnswerPlan checklist view", () => {
  it("answers a what-to-confirm ask with the checklist view when questions exist", () => {
    const result = selectAnswerPlan({
      ...base,
      question: "What should I check before I choose?",
      checklistReady: true,
    });
    expect(result.reason).toBe("checklist_question");
    expect(result.plan).toMatchObject({ intent: "quote_checklist", view: "checklist" });
  });
  it("serves a single non-medical offer", () => {
    const result = selectAnswerPlan({
      ...base,
      category: "credit",
      offerCount: 1,
      pairResolvable: false,
      question: "What must I confirm before we choose?",
      checklistReady: true,
    });
    expect(result.plan?.intent).toBe("quote_checklist");
  });
  it("keeps the standard view when the row carries no questions", () => {
    expect(
      selectAnswerPlan({
        ...base,
        category: "credit",
        question: "What should I check before I choose?",
      }).plan,
    ).toBeNull();
  });
});
