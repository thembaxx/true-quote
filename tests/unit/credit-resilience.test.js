import { describe, expect, it } from "vitest";
import { searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { searchCreditCard, searchCreditCards, cardPayoff } from "@/lib/engine/credit-card";
import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { amortizedPaymentCents, balanceTrend, scheduleTotalCents } from "@/lib/engine/money";

const loan = { principalZar: 50000, termMonths: 24 };
const home = { principalZar: 1000000, termMonths: 240 };
const card = { balanceZar: 10000, monthlyPaymentZar: 1000 };

describe("credit search boundaries", () => {
  for (const [search, valid] of [
    [searchCredit, loan],
    [searchHomeLoan, home],
    [searchCreditCard, card],
    [searchCreditCards, { desiredLimitZar: 10000 }],
  ]) {
    it(`${search.name} rejects malformed inputs without mutating the request or widening filters`, () => {
      expect(search(Object.freeze(valid)).options.length).toBeGreaterThan(0);
      const bad = [null, undefined, {}, { ...valid, providers: [null] }, { ...valid, limit: -1 }];
      for (const field of Object.keys(valid)) {
        for (const value of [undefined, null, "10000", NaN, Infinity, -1, 0, Number.MAX_VALUE]) {
          bad.push({ ...valid, [field]: value });
        }
      }
      if ("termMonths" in valid) bad.push({ ...valid, termMonths: valid.termMonths + 0.5 });
      for (const input of bad) {
        const result = search(Object.freeze(input));
        expect(result.options).toEqual([]);
        expect(result.caveats.join(" ")).toMatch(/try again/i);
        if (search === searchCreditCard) expect(result.neverSettlesCount).toBe(0);
      }
    });
  }

  it("does not charge a fee to settle an invalid balance or assume missing rates are zero", () => {
    const offer = CREDIT_CARD_OFFERS[0];
    for (const args of [
      [offer, -1],
      [offer, NaN],
      [{ ...offer, annualRatePct: NaN }, 10000],
      [{ ...offer, monthlyFeeZar: Infinity }, 10000],
    ]) {
      expect(cardPayoff(...args, 500)).toEqual({ months: 0, totalPaidCents: 0, settleable: false });
    }
  });
});

describe("repayment simulation", () => {
  it("rejects invalid periods, unsafe arithmetic and malformed fees without plotting settlement", () => {
    for (const [months, fee, rate] of [
      [1.5, 0, 12],
      [1201, 0, 12],
      [12, NaN, 12],
      [12, Infinity, 12],
      [12, -1, 12],
      [12, 0, Number.MAX_VALUE],
      [12, 0, -1],
    ]) {
      expect(scheduleTotalCents(10000, rate, 1000, months, fee)).toBe(0);
      expect(balanceTrend(10000, rate, 1000, months, 1, fee)).toEqual([
        { label: "Month 0", balanceZar: 100 },
      ]);
    }
    expect(amortizedPaymentCents(120000, 1e-16, 12)).toBe(10000);
    expect(scheduleTotalCents(1200, 0, 1, 1200)).toBe(1200);
  });

  // Reconstruct each statement in cents using integer basis points, independent
  // of the engine's interest formula and its chart sampling interval.
  for (const [search, input] of [
    [searchCredit, { ...loan, termMonths: 6 }],
    [searchCredit, loan],
    [searchHomeLoan, home],
    [searchHomeLoan, { ...home, termMonths: 360 }],
    [searchCreditCard, card],
    [searchCreditCard, { ...card, monthlyPaymentZar: 20000 }],
  ]) {
    it(`${search.name} reconciles ${JSON.stringify(input)} to every statement`, () => {
      const cents = (n) => Math.round(n * 100);
      const { options } = search(input);
      expect(options.length).toBeGreaterThan(0);
      for (const row of options) {
        const principal = cents(input.principalZar ?? input.balanceZar);
        const fee =
          cents(row.monthlyFeeZar ?? row.monthlyServiceFeeZar) +
          cents(row.monthlyCreditLifeZar ?? 0);
        const payment = cents(row.monthlyTotalZar ?? row.monthlyPaymentZar);
        const term = input.termMonths ?? row.monthsToSettle;
        const basisPoints = Math.round(row.annualRatePct * 100);
        let total = cents(row.initiationFeeZar ?? 0);
        const balances = [principal];
        for (let month = 1; month <= term; month++) {
          const outstanding = balances.at(-1);
          const interest = Math.floor((outstanding * basisPoints + 60000) / 120000);
          const due = outstanding + interest + fee;
          const paid = month === term && input.termMonths ? due : Math.min(payment, due);
          total += paid;
          balances.push(due - paid);
        }
        expect(balances.at(-1)).toBe(0);
        expect(cents(row.totalRepayableZar), row.offerId).toBe(total);
        expect(cents(row.totalCostZar)).toBe(total - principal);
        expect(row.balanceTrend.at(-1)).toEqual({ label: `Month ${term}`, balanceZar: 0 });
        for (const point of row.balanceTrend) {
          expect(cents(point.balanceZar)).toBe(balances[Number(point.label.split(" ")[1])]);
        }
      }
    });
  }
});
