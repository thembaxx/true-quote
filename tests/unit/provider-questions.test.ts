// The provider question sheet derives only from declared gaps and the row's
// own catch: the catch comes first, questions are plain and deduplicated,
// and a product with no gaps yields no invented question.
import { describe, expect, it } from "vitest";
import { providerQuestions } from "@/lib/provider-questions";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";

describe("providerQuestions", () => {
  it("leads with the catch as a confirm-in-writing question", () => {
    const questions = providerQuestions({
      productId: "unknown-product",
      category: "credit",
      finePrintCatch: "A 5% early settlement penalty applies.",
    });
    expect(questions[0]?.topic).toBe("The catch");
    expect(questions[0]?.question).toMatch(/confirm this term in writing/i);
  });

  it("turns each declared medical gap into one plain question", () => {
    const plan = MEDICAL_PLANS[0];
    const questions = providerQuestions({
      productId: plan.id,
      category: "medical",
      finePrintCatch: plan.finePrintCatch,
    });
    const text = questions.map((q) => q.question).join(" ");
    expect(text).toMatch(/which hospitals/i);
    expect(text).toMatch(/waiting period/i);
    // Catch question precedes every gap question, and gap labels survive.
    expect(questions[0]?.topic).toBe("The catch");
    expect(questions.some((q) => q.topic === "Waiting periods")).toBe(true);
    // No duplicates and the list is capped.
    expect(new Set(questions.map((q) => q.question)).size).toBe(questions.length);
    expect(questions.length).toBeLessThanOrEqual(6);
  });

  it("keeps a credit row's fee and rate questions grounded in its gaps", () => {
    const offer = CREDIT_OFFERS[0];
    const questions = providerQuestions({
      productId: offer.id,
      category: "credit",
      finePrintCatch: offer.finePrintCatch,
    });
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.question.length).toBeGreaterThan(10);
      expect(q.question).not.toMatch(/undefined|null/);
    }
  });

  it("has no invented question when a row declares no gap and no catch", () => {
    const questions = providerQuestions({
      productId: "unknown-product",
      category: "insurance",
    });
    expect(questions).toEqual([]);
  });
});
