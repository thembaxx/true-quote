import { describe, expect, it } from "vitest";
import { splitCatch } from "@/lib/catch-preview";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar } from "@/lib/engine/money";
import { ENTRY_PROOF } from "@/lib/entry-proof";

describe("entry proof receipt", () => {
  it("quotes one real published rate-table row without inventing figures", () => {
    const plan =
      MEDICAL_PLANS.find((row) => row.id === "bonitas-bonstart-plus") ?? MEDICAL_PLANS[0];
    expect(ENTRY_PROOF.provider).toBe(plan.scheme);
    expect(ENTRY_PROOF.plan).toBe(plan.plan);
    expect(ENTRY_PROOF.monthlyZar).toBe(plan.principalMonthlyZar);
    expect(formatZar(ENTRY_PROOF.monthlyZar)).toBe(formatZar(plan.principalMonthlyZar));
    expect(ENTRY_PROOF.catchLead).toBe(splitCatch(plan.finePrintCatch, 110).lead);
    expect(plan.finePrintCatch).toContain(ENTRY_PROOF.catchLead);
    expect(ENTRY_PROOF.sourceUrl).toBe(plan.sourceUrl);
    expect(ENTRY_PROOF.sourceHost).toBe(new URL(plan.sourceUrl).hostname.replace(/^www\./, ""));
    expect(ENTRY_PROOF.effectiveLabel).toMatch(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
  });
});
