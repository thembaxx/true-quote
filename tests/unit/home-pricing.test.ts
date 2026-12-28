import { rateCardStaleFrom } from "@/lib/data/rate-card";
import { it, expect } from "vitest";
import { currentHomeLoans, HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { checkQuote } from "@/lib/engine/quote-check";
import { quoteChecks } from "@/lib/products";
import { paymentPreview } from "@/lib/payment-preview";
import { runBondRateShock } from "@/lib/micro-tool";

const input = { principalZar: 1000000, termMonths: 240 };
it("compares only published individual bond fees at the same dated rate", () => {
  const { options } = searchHomeLoan({ ...input, monthlyBudgetZar: 10221.28 });
  expect(options.map((o) => [o.lender, o.initiationFeeZar])).toEqual([
    ["Nedbank", 6037],
    ["FNB", 6037.5],
    ["Standard Bank", 6037.5],
  ]);
  expect(searchHomeLoan({ ...input, providers: ["Absa"] }).options).toEqual([]);
  for (const row of HOME_LOAN_OFFERS) {
    expect(row.sourceUrl).toMatch(/^https:/);
    expect(row.benchmarkUrl).toContain("resbank.co.za");
    expect(row.benchmarkDate).toBe("2026-12-28");
  }
  for (const q of options) {
    expect(q).toMatchObject({
      annualRatePct: 10.75,
      monthlyInstalmentZar: 10152.29,
      monthlyFeeZar: 69,
      monthlyTotalZar: 10221.29,
      withinBudget: false,
    });
    expect(q.totalRepayableZar).toBe(2453108.96 + q.initiationFeeZar);
    expect(q.balanceTrendRateUp.at(-1)?.balanceZar).toBe(0);
    const attributes = {
      annualRatePct: q.annualRatePct,
      monthlyFeeZar: q.monthlyFeeZar,
      initiationFeeZar: q.initiationFeeZar,
      totalRepayableZar: q.totalRepayableZar,
      totalCostZar: q.totalCostZar,
    };
    const offer = {
      category: "credit" as const,
      productId: q.offerId,
      provider: q.lender,
      name: q.product,
      monthlyZar: q.monthlyTotalZar,
      finePrintCatch: q.finePrintCatch,
      attributes,
    };
    expect(paymentPreview(offer, 240, 0, 0)?.total).toBe(q.totalRepayableZar);
    const shock = runBondRateShock({ ...input, offerId: q.offerId, rateDeltaPct: 2 })!;
    expect(shock.shockedTotalCostZar).toBeCloseTo(
      paymentPreview(offer, 240, 0, 2)!.total - input.principalZar,
      2,
    );
    expect(
      runBondRateShock({ ...input, offerId: q.offerId, termMonths: 361, rateDeltaPct: 2 }),
    ).toBeNull();
  }
});
it("keeps personal terms on device and charges a financed fee once", () => {
  expect(quoteChecks("Check my home loan quote")).toEqual(["home-agreement"]);
  expect(quoteChecks("Absa home loan")).toEqual(["home-agreement"]);
  expect(quoteChecks("compare home loans")).toEqual([]);
  const data = {
    principal: "1000000",
    rate: "10.75",
    term: "240",
    initiation: "6037.50",
    service: "69",
    insurance: "0",
    financed: "0",
  };
  const q = checkQuote("home-agreement", data).rows[0];
  expect(q.primary.cents).toBe(1022129);
  expect(Object.fromEntries(q.facts)["Total repayable"]).toMatchObject({ cents: 245914646 });
  const financed = checkQuote("home-agreement", {
    ...data,
    rate: "0",
    term: "2",
    financed: "1",
    insurance: "100",
  }).rows[0];
  expect(Object.fromEntries(financed.facts)).toMatchObject({
    "Amount financed": { cents: 100603750 },
    "Upfront initiation fee": { cents: 0 },
    "Total insurance": { cents: 20000 },
    "Total repayable": { cents: 100637550 },
  });
});
it("rotates dated fees and excludes missing renewals without borrowing last year's prices", () => {
  const next = currentHomeLoans(new Date("2027-01-01T00:00:00Z"));
  expect(next.map((o) => o.lender)).toEqual(["FNB", "Standard Bank"]);
  expect(rateCardStaleFrom(next[1])?.toISOString().slice(0, 10)).toBe("2027-03-28");
  expect(next[1].sourceUrl).toContain("2027.pdf");
  expect(currentHomeLoans(new Date("2027-04-01T00:00:00Z"))).toEqual([]);
});
