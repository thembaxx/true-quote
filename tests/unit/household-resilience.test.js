import { describe, it, expect } from "vitest";
import { searchMedical, searchMedicalYear } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { householdTotal } from "@/lib/engine/household";
import { searchCredit } from "@/lib/engine/credit";

describe("incomplete comparisons", () => {
  it("does not infer an assessed premium from age", () => {
    const cover = { product: "car", sumInsuredZar: 180000 };
    for (const ageYears of [undefined, NaN, 17, 101]) {
      const result = searchInsurance(Object.freeze({ ...cover, ageYears }));
      expect(result.quotes).toEqual([]);
      expect(result.caveats.length).toBeGreaterThan(0);
    }
    expect(searchInsurance({ ...cover, ageYears: 65 }).quotes.length).toBe(0);
    expect(
      searchInsurance({ product: "phone", sumInsuredZar: 5000 }).quotes.length,
    ).toBeGreaterThan(0);
  });

  it("does not silently change dependants or charge for invalid events", () => {
    for (const search of [searchMedical, searchMedicalYear]) {
      for (const input of [
        { children: -1 },
        { children: 11 },
        { children: 2, childAges: [8] },
        { children: 0, providers: [null] },
      ]) {
        expect(search(Object.freeze(input)).options).toEqual([]);
      }
      expect(search({ children: 2, childAges: [8, 10] }).options.length).toBeGreaterThan(0);
    }
    for (const gpVisitsPerYear of [-1, 1.5, Infinity, 25]) {
      expect(searchMedicalYear({ children: 0, gpVisitsPerYear }).options).toEqual([]);
    }
  });

  it("names every omitted category while retaining valid prices", () => {
    const input = { children: 1, monthlyBudgetZar: 5000 };
    const result = householdTotal(
      Object.freeze({
        ...input,
        insurance: { product: "car", sumInsuredZar: 180000 },
        loan: { principalZar: 50000, termMonths: 0 },
      }),
    );
    expect(result.parts).toEqual(householdTotal(input).parts);
    expect(result.unpriced.map((row) => row.category)).toEqual(["insurance", "credit"]);
    expect(result.caveats.join(" ")).toMatch(/insurance is excluded/i);
    expect(result.caveats.join(" ")).toMatch(/omits credit/);
  });

  it.each([6, 12, 13])("counts the actual first year of a %i month loan", (termMonths) => {
    const loan = { principalZar: 50000, termMonths };
    const option = searchCredit(loan).options[0];
    const result = householdTotal({ children: 0, monthlyBudgetZar: 20000, loan });
    const annual = result.parts.find((row) => row.category === "credit").annualZar;
    expect(annual).toBe(
      termMonths <= 12
        ? option.totalRepayableZar
        : Math.round((option.monthlyTotalZar * 12 + option.initiationFeeZar) * 100) / 100,
    );
  });
});
