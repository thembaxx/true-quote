import { describe, expect, it } from "vitest";
import { parseRandInput, parseRenewalLetter } from "@/lib/renewal-import";

describe("parseRandInput", () => {
  it("reads rand amounts with grouping, spaces or decimal commas", () => {
    expect(parseRandInput("5200")).toBe(5200);
    expect(parseRandInput("R5 200")).toBe(5200);
    expect(parseRandInput("R5,200")).toBe(5200);
    expect(parseRandInput("R5 200,50")).toBe(5200.5);
    expect(parseRandInput("5200.50")).toBe(5200.5);
  });

  it("refuses text that is not a rand amount", () => {
    expect(parseRandInput("")).toBeNull();
    expect(parseRandInput("about 5k")).toBeNull();
    expect(parseRandInput("-5200")).toBeNull();
    expect(parseRandInput("52,00,00")).toBeNull();
  });
});

describe("parseRenewalLetter", () => {
  it("matches a scheme, option and labelled monthly contribution", () => {
    const parsed = parseRenewalLetter(
      "BONITAS MEDICAL SCHEME\nOption: BonStart Plus\nTotal monthly contribution: R5 236,00\nRenewal date: 1 January 2027",
    );
    expect(parsed.planId).toBe("bonitas-bonstart-plus");
    expect(parsed.planLabel).toBe("Bonitas BonStart Plus");
    expect(parsed.monthlyZar).toBe(5236);
    expect(parsed.schemeOnly).toBe(false);
  });

  it("does not guess when the scheme matched but the option did not", () => {
    const parsed = parseRenewalLetter(
      "Discovery Health Medical Scheme\nYour plan: Classic Saver\nMonthly premium: R4 100",
    );
    expect(parsed.planId).toBeNull();
    expect(parsed.schemeOnly).toBe(true);
    expect(parsed.candidates.length).toBeGreaterThan(0);
    expect(parsed.monthlyZar).toBe(4100);
  });

  it("does not choose between two tied monthly amounts", () => {
    const parsed = parseRenewalLetter(
      "Momentum Health Evolve\nMonthly premium: R2 176\nMonthly premium: R2 500",
    );
    expect(parsed.planId).toBe("momentum-evolve");
    expect(parsed.monthlyZar).toBeNull();
    expect(parsed.amountOptions).toEqual([2176, 2500]);
  });

  it("returns no plan and no amount for unrelated text", () => {
    const parsed = parseRenewalLetter("Thanks for your call. Please hold.");
    expect(parsed.planId).toBeNull();
    expect(parsed.planLabel).toBeNull();
    expect(parsed.monthlyZar).toBeNull();
    expect(parsed.amountOptions).toEqual([]);
  });
});
