// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InlineResult } from "@/components/InlineResult";
import { adjustmentFor, type InlineOffer } from "@/lib/inline-result";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { searchCreditCard, searchCreditCards } from "@/lib/engine/credit-card";
import { formatZar } from "@/lib/engine/money";

afterEach(cleanup);
function show(
  tool: string,
  inputs: Record<string, unknown>,
  id: string,
  catchText: string,
  monthlyZar: number,
) {
  const best: InlineOffer = {
    productId: id,
    provider: "Issuer",
    name: "Product",
    category: tool === "searchInsuranceQuotes" ? "insurance" : "credit",
    monthlyZar,
    finePrintCatch: catchText,
  };
  const { container } = render(
    <InlineResult
      summary={{ best, offers: [best], metrics: [], scenario: null, basis: "rank", count: 1 }}
      adjustmentContext={adjustmentFor({ tool, inputs }, [best])}
    />,
  );
  expect(container.querySelectorAll("[data-inline-adjustment]")).toHaveLength(1);
  expect(container.querySelector("[data-catch-block]")).toBeTruthy();
  return () => container.querySelector("[data-inline-adjustment]")!.textContent;
}
function change(amount: number) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: String(amount) } });
}
describe("same product estimates", () => {
  it("recomputes premiums and excess for the original plan", () => {
    const inputs = { product: "phone" as const, sumInsuredZar: 4000, ageYears: 40 };
    const plan = searchInsurance(inputs).quotes[0];
    const text = show(
      "searchInsuranceQuotes",
      inputs,
      plan.planId,
      plan.finePrintCatch,
      plan.monthlyPremiumZar,
    );
    change(6500);
    const row = searchInsurance({ ...inputs, sumInsuredZar: 6500 }).quotes.find(
      (q) => q.planId === plan.planId,
    )!;
    for (const amount of [row.excessZar, row.monthlyPremiumZar, row.annualPremiumZar])
      expect(text()).toContain(formatZar(amount));
  });
  it("changes the phone price band, clears unavailable totals and resets to the original price", () => {
    const inputs = { product: "phone" as const, sumInsuredZar: 4000 };
    const plan = searchInsurance(inputs).quotes[0];
    const text = show(
      "searchInsuranceQuotes",
      inputs,
      plan.planId,
      plan.finePrintCatch,
      plan.monthlyPremiumZar,
    );
    change(250);
    fireEvent.click(screen.getByRole("radio", { name: "1 claim" }));
    expect(screen.getByText("R169").parentElement?.getAttribute("aria-hidden")).toBe("false");
    change(8001);
    expect(text()).toContain("No rate");
    expect(screen.queryByRole("radiogroup", { name: "Cost view" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Reset to/ }));
    expect(screen.getByText("R2 116").parentElement?.getAttribute("aria-hidden")).toBe("false");
  });
  for (const home of [true, false]) {
    const search = home ? searchHomeLoan : searchCredit;
    const tool = home ? "calculateHomeLoanOptions" : "calculateCreditOptions";
    it("prices the original lender for " + tool, () => {
      const inputs = { principalZar: home ? 1000000 : 50000, termMonths: home ? 240 : 36 };
      const original = search(inputs).options[0];
      const text = show(
        tool,
        inputs,
        original.offerId,
        original.finePrintCatch,
        original.monthlyTotalZar,
      );
      const termMonths = home ? 180 : 48;
      fireEvent.click(screen.getByRole("button", { name: `${termMonths} months` }));
      const row = search({ ...inputs, termMonths }).options.find(
        (o) => o.offerId === original.offerId,
      )!;
      for (const amount of [row.totalCostZar, row.totalRepayableZar, row.monthlyTotalZar])
        expect(text()).toContain(formatZar(amount));
      expect(text()).toContain(row.finePrintCatch);
    });
  }
  it("uses the same card and warns about payments below interest and fees", () => {
    const inputs = { balanceZar: 20000, monthlyPaymentZar: 1000 };
    const card = searchCreditCard(inputs).options[0];
    const text = show(
      "calculateCreditCardOptions",
      inputs,
      card.offerId,
      card.finePrintCatch,
      card.monthlyPaymentZar,
    );
    change(1500);
    const row = searchCreditCard({ ...inputs, monthlyPaymentZar: 1500 }).options.find(
      (o) => o.offerId === card.offerId,
    )!;
    expect(text()).toContain(formatZar(row.totalRepayableZar));
    expect(text()).toContain(row.monthsToSettle + " months");
    change(100);
    expect(text()).toContain("interest and fees");
  });
  it("keeps the limit tied to the card even when it leaves the result", () => {
    const inputs = { desiredLimitZar: 20000 };
    const card = searchCreditCards(inputs).options[0];
    const text = show(
      "searchCreditCards",
      inputs,
      card.offerId,
      card.finePrintCatch,
      card.monthlyFeeZar,
    );
    expect(text()).toContain("Approval depends");
    if (!card.maxLimitZar) throw Error("Missing Capitec ceiling");
    change(card.maxLimitZar + 1);
    expect(text()).toContain("Above");
    expect(text()).toContain(formatZar(card.maxLimitZar));
  });
  it.each([
    ["searchInsuranceQuotes", { product: "phone", sumInsuredZar: 20000 }],
    ["calculateHomeLoanOptions", { principalZar: 1000000, termMonths: 240 }],
    ["calculateCreditOptions", { principalZar: 50000, termMonths: 36 }],
    ["calculateCreditCardOptions", { balanceZar: 20000, monthlyPaymentZar: 1000 }],
    ["searchCreditCards", { desiredLimitZar: 20000 }],
  ] as const)("never substitutes a missing row for %s", (tool, inputs) => {
    expect(show(tool, inputs, "missing", "Check the terms.", 100)()).toMatch(/these tables/);
  });
});
