// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DecisionAnswer } from "@/components/DecisionAnswer";
import { DecisionBudget } from "@/components/DecisionBudget";
import { HouseholdDecision, householdDecisionOutput } from "@/components/HouseholdDecision";
import { LoanTermPreview } from "@/components/live/LoanTermPreview";
import { QuoteProvider } from "@/components/quote-context";
import { searchCredit } from "@/lib/engine/credit";
import { householdOptions, householdTotal } from "@/lib/engine/household";
import { formatZar, toCents } from "@/lib/engine/money";
import { prepareHouseholdSwitches } from "@/lib/household-switching";
import { REFINE_QUERY_EVENT, REPLY_EVENT } from "@/lib/refine-event";
import { presentation } from "@/lib/presentation";

const normal = (text: string | null) => text?.replace(/\s+/g, " ");

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

function choose(picker: string, option: string) {
  fireEvent.click(screen.getByRole("button", { name: picker }));
  fireEvent.click(screen.getByRole("option", { name: option }));
}

describe("decision replies", () => {
  it("does not treat an empty household result as a priced budget", () => {
    const inputs = { children: 0, adults: 1, monthlyBudgetZar: 4000 };
    const output = householdTotal(inputs);
    expect(householdDecisionOutput.safeParse({ inputs, ...output }).success).toBe(true);
    expect(householdDecisionOutput.safeParse({ inputs, ...output, parts: [] }).success).toBe(false);
  });

  it("keeps a partial total qualified when a person changes their budget", () => {
    render(<DecisionBudget monthlyZar={2400} initial={3000} partial />);
    fireEvent.change(screen.getByLabelText("Monthly budget in rand"), {
      target: { value: "2000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check budget" }));
    const status = normal(screen.getByRole("status").textContent);
    expect(status).toContain(`Priced items only: ${normal(formatZar(400))} over`);
  });

  it("switches between shown offers without sending a refinement", () => {
    const send = vi.fn();
    const offers = [0, 1].map((n) => ({
      productId: `test-${n}`,
      provider: `Provider ${n}`,
      name: `Plan ${n}`,
      category: "insurance" as const,
      monthlyZar: 1000 + n * 100,
      finePrintCatch: `Condition ${n}`,
    }));
    const reply = vi.fn();
    const select = vi.fn();
    window.addEventListener(REFINE_QUERY_EVENT, send);
    window.addEventListener(REPLY_EVENT, reply);
    try {
      render(
        <DecisionAnswer
          offers={offers}
          first={offers[0]}
          turnId="offer-test"
          gp={false}
          onSelectedOffer={select}
        />,
      );
      fireEvent.click(screen.getByRole("radio", { name: "Provider 1 · Plan 1" }));
      fireEvent.click(screen.getByRole("button", { name: "Ask about it" }));
      const target = reply.mock.calls[0][0].detail;
      expect(screen.getByRole("heading", { name: "Provider 1 · Plan 1" })).toBeTruthy();
      expect(screen.getByText("Condition 1")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Side by side" }));
      expect(
        screen.getByRole("button", { name: "First offer · Provider 1 · Plan 1" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Second offer · Provider 0 · Plan 0" }),
      ).toBeTruthy();
      expect(target).toMatchObject({
        productId: "test-1",
        turn: "offer-test",
        fieldKey: "selected-offer",
      });
      expect(select).toHaveBeenLastCalledWith("offer-test", target);
      expect(presentation("What's the catch?", "offer-test", target)).toMatchObject({
        product: "test-1",
        field: "catch",
      });
      expect(presentation("How do I apply?", "offer-test", target)).toBeNull();
      expect(send).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(REFINE_QUERY_EVENT, send);
      window.removeEventListener(REPLY_EVENT, reply);
    }
  });

  it("shortlists a term change with live evidence for the same lender and amount", () => {
    const inputs = { principalZar: 20000, termMonths: 36 };
    const [loan] = searchCredit(inputs).options;
    const onOpen = vi.fn();
    render(
      <QuoteProvider onOpen={onOpen}>
        <LoanTermPreview
          inputs={inputs}
          turnId="loan-test"
          offer={{
            productId: loan.offerId,
            category: "credit",
            provider: loan.lender,
            name: loan.product,
            monthlyZar: loan.monthlyTotalZar,
            finePrintCatch: loan.finePrintCatch,
          }}
        />
      </QuoteProvider>,
    );
    choose("Repayment term", "48 months");
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Shortlist adjusted offer" }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ productId: loan.offerId }), {
      kind: "live",
      category: "credit",
      turnId: "loan-test",
      inputs: { ...inputs, termMonths: 48 },
    });
  });

  it("recalculates a partial household total when insurance is swapped, keeping the original", async () => {
    const inputs = {
      adults: 2,
      children: 1,
      childAges: [24],
      monthlyBudgetZar: 5000,
      insurance: { product: "car" as const, sumInsuredZar: 150000, ageYears: 35 },
      loan: { principalZar: 500000, termMonths: 36 },
    };
    const output = householdDecisionOutput.parse({ inputs, ...householdTotal(inputs) });
    const [original, alternative] = householdOptions(inputs).options.insurance;
    const monthly =
      toCents(output.monthlyTotalZar) -
      toCents(original.monthlyZar) +
      toCents(alternative.monthlyZar);
    const annual =
      toCents(output.annualTotalZar) - toCents(original.annualZar) + toCents(alternative.annualZar);
    render(<HouseholdDecision output={output} turnId="household-test" />);
    fireEvent.click(screen.getByRole("button", { name: "Try other household options" }));
    await screen.findByRole("button", { name: "Insurance policy" });
    choose("Insurance policy", `${alternative.provider} · ${alternative.name}`);
    expect(screen.getByText("This is a partial total, not a full household budget.")).toBeTruthy();
    expect(screen.getByText("Priced monthly subtotal").nextElementSibling?.textContent).toBe(
      formatZar(monthly / 100),
    );
    expect(screen.getByText("Priced 12-month subtotal").nextElementSibling?.textContent).toBe(
      formatZar(annual / 100),
    );
    expect(normal(screen.getByText(/^Original priced subtotal/).textContent)).toContain(
      normal(formatZar(output.monthlyTotalZar)),
    );
    const gap = toCents(inputs.monthlyBudgetZar) - monthly;
    const budgetResult =
      gap === 0
        ? "Exactly at"
        : `${normal(formatZar(Math.abs(gap) / 100))} ${gap < 0 ? "over" : "under"}`;
    expect(normal(screen.getByText(/^Priced items only:/).textContent)).toContain(budgetResult);
  });

  it("refuses alternatives when the device cannot reproduce the original rates", () => {
    const inputs = { children: 0, monthlyBudgetZar: 4000 };
    const original = { inputs, ...householdTotal(inputs) };
    expect(
      prepareHouseholdSwitches({ ...original, monthlyTotalZar: original.monthlyTotalZar + 1 }),
    ).toEqual({
      status: "different-baseline",
    });
  });

  it("keeps the last valid check when the new budget is invalid", () => {
    render(<DecisionBudget monthlyZar={2500} initial={3000} />);
    fireEvent.change(screen.getByLabelText("Monthly budget in rand"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Check budget" }));
    expect(screen.getByRole("alert").textContent).toContain("Enter a budget in rand");
    expect(normal(screen.getByRole("status").textContent)).toContain(
      `${normal(formatZar(500))} under`,
    );
  });
});
