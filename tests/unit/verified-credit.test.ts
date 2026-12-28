import { it, expect } from "vitest";
import { checkQuote } from "@/lib/engine/quote-check";
import { quoteChecks } from "@/lib/products";
import { loanSchedule } from "@/lib/engine/agreement";
import { searchCreditCard, searchCreditCards } from "@/lib/engine/credit-card";
import { searchCredit } from "@/lib/engine/credit";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";

it("keeps sources and verified fees separate from personalised card terms", () => {
  for (const row of [...CREDIT_CARD_OFFERS, ...CREDIT_OFFERS]) {
    expect(row.sourceUrl).toMatch(/^https:\/\//);
    expect(row.reviewedOn).toBeTruthy();
  }
  const { options } = searchCreditCards({ desiredLimitZar: 5000 });
  expect(options.map((o) => [o.lender, o.monthlyFeeZar, o.firstYearZar])).toEqual([
    ["Capitec", 50, 700],
    ["FNB", 65, undefined],
    ["Nedbank", 65, undefined],
  ]);
  expect(
    searchCreditCard({ providers: ["FNB"], balanceZar: 10000, monthlyPaymentZar: 1 })
      .neverSettlesCount,
  ).toBe(0);
  expect(options.every((o) => !("annualRatePct" in o))).toBe(true);
  expect(
    searchCreditCard({ providers: ["FNB"], balanceZar: 5000, monthlyPaymentZar: 500 }).options,
  ).toEqual([]);
});
it("does not extrapolate Capitec's example pairs or price GoTyme without terms", () => {
  expect(
    searchCredit({ providers: ["Capitec"], principalZar: 50000, termMonths: 36 }).options,
  ).toHaveLength(0);
  expect(
    searchCredit({ providers: ["GoTyme"], principalZar: 50000, termMonths: 24 }).options,
  ).toHaveLength(0);
  const loan = searchCredit({ providers: ["Capitec"], principalZar: 50000, termMonths: 24 })
    .options[0];
  expect(loan.annualRatePct).toBe(28.25);
  expect(loan.lowerMonthlyZar).toBeLessThan(loan.monthlyTotalZar);
  expect(loan.monthlyCreditLifeZar).toBeUndefined();
  expect(loan.finePrintCatch).toMatch(/before credit life/i);
});
it("prices credit life separately on each opening balance", () => {
  const base = {
    principal: 200000,
    months: 2,
    initiation: 10000,
    service: 1000,
    financeFee: false,
    rate: 0,
    life: { kind: "balance" as const, cents: 300 },
  };
  const schedule = loanSchedule(base);
  expect(schedule).toMatchObject({
    first: 101600,
    last: 101300,
    cover: 900,
    total: 212900,
    firstYear: 212900,
    interest: 0,
  });
  const financed = loanSchedule({ ...base, financeFee: true });
  expect(financed).toMatchObject({
    financed: 210000,
    upfront: 0,
    first: 106630,
    last: 106315,
    total: 212945,
  });
  expect(loanSchedule({ ...base, life: { kind: "fixed", cents: 300 } }).cover).toBe(600);
  expect(loanSchedule({ ...base, rate: 12, financeFee: true }).interest).toBeGreaterThan(
    loanSchedule({ ...base, rate: 12 }).interest,
  );
});
it("reconciles every cent of financed credit over the term", () => {
  const schedule = loanSchedule({
    principal: 5000000,
    months: 48,
    rate: 22,
    initiation: 120750,
    financeFee: true,
    service: 6900,
    life: { kind: "balance", cents: 300 },
  });
  expect(schedule.total).toBe(5000000 + 120750 + 6900 * 48 + schedule.interest + schedule.cover);
  expect(schedule.firstYear).toBeLessThan(schedule.first * 12);
  expect(schedule.trend.at(-1)?.balanceZar).toBe(0);
});
it("uses statement terms without an opening charge and caps the last payment", () => {
  const input = { balance: "1000", rate: "12", payment: "600", service: "10" };
  const [card] = checkQuote("card-statement", input).rows;
  expect(Object.fromEntries(card.facts)).toMatchObject({
    "Final payment": { cents: 43420 },
    "Total fees": { cents: 2000 },
    "Total interest": { cents: 1420 },
    "Total repayable": { cents: 103420 },
  });
  expect(() => checkQuote("card-statement", { ...input, payment: "20" })).toThrow();
  expect(checkQuote("card-statement", { ...input, payment: "2000" }).rows[0].primary.cents).toBe(
    102000,
  );
  expect(quoteChecks("home loan agreement")).toEqual(["home-agreement"]);
  expect(quoteChecks("car loan agreement")).not.toContain("loan-agreement");
  expect(searchCredit({ principalZar: 2000, termMonths: 12 }).options).toEqual([]);
  expect(quoteChecks("Check my card statement")).toEqual(["card-statement"]);
  expect(quoteChecks("Check my personal loan quote")).toEqual(["loan-agreement"]);
});
