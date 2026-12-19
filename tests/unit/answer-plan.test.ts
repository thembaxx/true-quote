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

  it("falls back to the deterministic default for an eligible comparison", () => {
    const result = selectAnswerPlan(base);
    expect(result.reason).toBe("gp_eligible_default");
    expect(result.plan?.view).toBe("pair");
    expect(result.plan?.detail).toBe("at_count");
  });

  it("does not let a side-by-side or budget ask take the pair view", () => {
    expect(selectAnswerPlan({ ...base, question: "Show these two side by side" }).reason).toBe(
      "side_by_side",
    );
    expect(selectAnswerPlan({ ...base, question: "Can I afford this?" }).reason).toBe(
      "budget_question",
    );
  });

  it("keeps a hospital-plan comparison on the adaptive path", () => {
    // CodeRabbit (minor): "hospital" naming a plan tier is a product
    // comparison, not a network question, so the adaptive controls must stay.
    const result = selectAnswerPlan({ ...base, question: "Compare hospital-only medical aid" });
    expect(result.reason).toBe("gp_eligible_default");
    expect(result.plan?.view).toBe("pair");
    // A genuine coverage question still takes the fallback path.
    expect(selectAnswerPlan({ ...base, question: "Is my hospital covered?" }).reason).toBe(
      "network_question",
    );
  });
});
