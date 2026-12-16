import { paymentPreview } from "@/lib/payment-preview";
import { searchCredit } from "@/lib/engine/credit";
import { it, expect } from "vitest";
import { combinations, type Commitment } from "@/lib/commitments";
import { presentation } from "@/lib/presentation";
import { deskCopy } from "@/lib/desk-language";
const base: Commitment = {
  id: "1",
  number: 1,
  offer: {
    provider: "Test",
    name: "Fixture",
    category: "medical",
    productId: "one",
    monthlyZar: 12.01,
    finePrintCatch: "Limited",
  },
};
it("charges one alternative per product, once, with a separate reserve", () => {
  const choices = combinations(
    [
      base,
      { ...base, id: "2", offer: { ...base.offer, monthlyZar: 13 } },
      { ...base, id: "3", offer: { ...base.offer, category: "credit", monthlyZar: 7.99 } },
    ],
    23,
    2,
    1,
  );
  expect(choices.map((r) => r.left)).toEqual([0, -0.99]);
  expect(choices[0].payments).toBe(20);
  expect(combinations([base, base], 23, 2, 1)).toEqual([]);
  expect(combinations([base], 23, 2, -1)).toEqual([]);
  expect(combinations([base], NaN, 0, 0)).toEqual([]);
});
it("maps translated follow-ups only on exact matches", () => {
  for (const copy of Object.values(deskCopy)) {
    copy.commands.forEach((q, i) => {
      const reference = presentation(deskCopy["en-ZA"].commands[i], "turn");
      expect(reference).not.toBeNull();
      expect(presentation(q, "turn")).toEqual(reference);
      expect(presentation(q + " R400", "turn")).toBeNull();
    });
  }
});

it("reconciles every monthly cash flow to the verified repayment before allowing stress tests", () => {
  const quotes = searchCredit({ principalZar: 50000, termMonths: 36 }).options;
  expect(quotes.length).toBeGreaterThan(0);
  for (const q of quotes) {
    const offer = {
      ...base.offer,
      category: "credit" as const,
      productId: q.offerId,
      monthlyZar: q.monthlyTotalZar,
      attributes: {
        totalCostZar: q.totalCostZar,
        totalRepayableZar: q.totalRepayableZar,
        annualRatePct: q.annualRatePct,
        monthlyServiceFeeZar: q.monthlyServiceFeeZar,
        monthlyCreditLifeZar: q.monthlyCreditLifeZar,
        initiationFeeZar: q.initiationFeeZar,
      },
    };
    const plan = paymentPreview(offer, 36, 0, 0);
    expect(plan?.total).toBe(q.totalRepayableZar);
    expect(plan?.schedule.at(-1)?.balance).toBe(0);
    expect(paymentPreview(offer, 36, 500, 0)!.schedule.length).toBeLessThan(36);
    expect(paymentPreview(offer, 36, 0, 2)!.difference).toBeGreaterThan(0);
    expect(paymentPreview(offer, 37, 0, 0)).toBeNull();
    expect(paymentPreview({ ...offer, monthlyZar: 1 }, 36, 0, 0)).toBeNull();
  }
});
