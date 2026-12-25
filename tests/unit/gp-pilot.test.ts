import { describe, expect, it, vi } from "vitest";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { eventShareCents } from "@/lib/engine/medical";
import { describeGpOutcome, gpPairCohort } from "@/lib/gp-comparison";
import { selectAnswerPlan } from "@/lib/answer-plan";
import { gpPilotEnabled } from "@/lib/kill-switch";
import type { InlineOffer } from "@/lib/inline-result";

const offer = (productId: string): InlineOffer => {
  const plan = MEDICAL_PLANS.find((row) => row.id === productId)!;
  return {
    productId,
    provider: plan.scheme,
    name: plan.plan,
    category: "medical",
    monthlyZar: plan.principalMonthlyZar,
    finePrintCatch: plan.finePrintCatch,
  };
};

const pairs = MEDICAL_PLANS.flatMap((a, index) =>
  MEDICAL_PLANS.slice(index + 1).map((b) => [a, b] as const),
);
const known = pairs.find(([a, b]) => {
  const shareA = eventShareCents(a, "gp_visit");
  const shareB = eventShareCents(b, "gp_visit");
  const kind = describeGpOutcome(offer(a.id), offer(b.id), 0).kind;
  return (
    shareA !== null &&
    shareB !== null &&
    (kind === "reversal_no_tie" || kind === "tie_then_reversal")
  );
});
const other = pairs.find(([a, b]) => {
  const shareA = eventShareCents(a, "gp_visit");
  return shareA !== null && shareA === eventShareCents(b, "gp_visit");
});

describe("graded GP-first cohort", () => {
  it("uses the catalog reversal pair as the only automatic pilot cohort", () => {
    expect(known).toBeDefined();
    vi.stubEnv("ADAPTIVE_GP_VIEW", "1");
    expect(gpPairCohort(offer(known![0].id), offer(known![1].id))).toBe("known_base_reversal");
    expect(gpPilotEnabled("test", "100", "known_base_reversal")).toBe(true);
    expect(gpPilotEnabled("test", "100", "complete_known_base")).toBe(false);
    expect(gpPilotEnabled("test", "100", "incomplete_base")).toBe(false);
    expect(gpPilotEnabled("test", "0", "known_base_reversal")).toBe(false);
    expect(gpPilotEnabled("test", "1", "known_base_reversal")).toBe(false);
    expect(gpPilotEnabled("test", "100", undefined)).toBe(true);
    vi.unstubAllEnvs();
    expect(gpPilotEnabled("test", "100", "known_base_reversal")).toBe(false);
  });

  it("accepts a reversal request but keeps a same-base comparison on the standard path", () => {
    expect(
      selectAnswerPlan({
        question: "Compare GP visits; which becomes cheaper?",
        category: "medical",
        offerCount: 2,
        pairResolvable: true,
        blocked: false,
        pending: false,
        flagEnabled: true,
        verified: true,
        canReprice: true,
        gpCohort: "known_base_reversal",
      }).plan?.primary,
    ).toBe("review_annual_inputs");
    const sameBase = other!;
    const gpCohort = gpPairCohort(offer(sameBase[0].id), offer(sameBase[1].id));
    expect(gpCohort).toBe("complete_known_base");
    expect(
      selectAnswerPlan({
        question: "Compare GP visits; which becomes cheaper?",
        category: "medical",
        offerCount: 2,
        pairResolvable: true,
        blocked: false,
        pending: false,
        flagEnabled: true,
        verified: true,
        canReprice: true,
        gpCohort,
      }).plan,
    ).toBeNull();
  });
});
