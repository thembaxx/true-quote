import { it, expect } from "vitest";
import type { UIMessage } from "ai";
import { draftFields, applyDraftField, draftHint } from "@/lib/draft-fields";
import { householdCounts } from "@/lib/household-preference";
import { changedSources } from "@/lib/rate-history";
import { visitCurve, compareGp } from "@/lib/engine/explore";
import fixture from "../fixtures/medical-transcript.json";

it("edits one exact span, preserves other values, and rejects invalid terms", () => {
  const text = "Personal loan of R50 000,50 over 36 months.";
  const [amount, term] = draftFields(text);
  expect(amount.amount).toBe(50000.5);
  expect(applyDraftField(text, amount, "47 000,02")).toBe(
    "Personal loan of R47000.02 over 36 months.",
  );
  expect(applyDraftField(text, amount, "500001")).toBeNull();
  expect(applyDraftField(text, term, "73")).toBeNull();
  expect(applyDraftField(text, term, "37")).toBe("Personal loan of R50 000,50 over 37 months.");
  expect(draftFields("R12.345 or R10k")).toEqual([]);
  expect(draftFields("loan for a child 9 years old")).toEqual([]);
});
it("keeps one selected count and inflects the units", () => {
  const text = "2 adults and 2 children";
  const selected = draftFields(text)[1];
  expect(applyDraftField(text, selected, "1")).toBe("2 adults and 1 child");
  expect(draftHint("check my", true)).toBe("Check my budget");
  expect(householdCounts({ children: 1, adults: 2, income: 123 })).toEqual({
    adults: 2,
    children: 1,
  });
  expect(householdCounts({ children: -1, adults: 2 })).toBeNull();
});
it("uses the saved rate version and flags a changed table", () => {
  const parts = fixture.messages[1].parts as UIMessage["parts"];
  expect(changedSources(parts)).toEqual([]);
  const older = JSON.parse(JSON.stringify(parts).replaceAll("2027-01-01", "2025-01-01"));
  expect(changedSources(older)).toContain("Bonitas");
});
it("every chart point agrees with the typed comparison", () => {
  const a = { category: "medical", productId: "bonitas-bonstart-plus", monthlyZar: 6201 };
  const b = { category: "medical", productId: "medihelp-medmove", monthlyZar: 7392 };
  const points = visitCurve(a, b)!;
  expect(points).toHaveLength(25);
  points.forEach((v, i) => {
    const result = compareGp(a, b, i)!;
    expect(v).toBeCloseTo(result.first - result.second, 2);
  });
  expect(visitCurve(a, a)).toBeNull();
});

it("only suggests GP comparisons after two medical plans", () => {
  expect(draftHint("can gp", true)).toBe("");
  expect(draftHint("can gp", true, 1)).toBe("");
  expect(draftHint("can gp", true, 2)).toBe("Can GP visits change the ranking?");
  expect(draftHint("is my", true, 1)).toBe("Is my hospital covered?");
});
