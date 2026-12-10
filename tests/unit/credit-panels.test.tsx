// @vitest-environment jsdom
// The credit and home-loan what-if panels price on the shared deferred
// snapshot: instalment figures, risk balance and lock evidence all read the
// snapshot the search priced, and shortlisting disables while it settles.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CreditCardLimitLivePanel } from "@/components/live/CreditCardLimitLivePanel";
import { CreditCardLivePanel } from "@/components/live/CreditCardLivePanel";
import { CreditLivePanel } from "@/components/live/CreditLivePanel";
import { HomeLoanLivePanel } from "@/components/live/HomeLoanLivePanel";
import { QuoteProvider } from "@/components/quote-context";
import { DEFAULT_PROFILE } from "@/lib/profile";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function wrap(node: React.ReactNode) {
  return (
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      {node}
    </QuoteProvider>
  );
}

describe("CreditLivePanel", () => {
  it("renders priced options and stays settled after an amount move", () => {
    render(
      wrap(
        <CreditLivePanel
          initial={{ principalZar: 50000, termMonths: 24 }}
          profile={DEFAULT_PROFILE}
          turnId="turn-1"
        />,
      ),
    );
    expect(screen.getByLabelText("Loan amount amount")).toBeTruthy();
    const amount = screen.getByLabelText("Loan amount amount") as HTMLInputElement;
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: "75000" } });
    const button = screen.getByRole("button", {
      name: /Shortlist this quote/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});

describe("HomeLoanLivePanel", () => {
  it("renders priced options and stays settled after an amount move", () => {
    render(
      wrap(
        <HomeLoanLivePanel initial={{ principalZar: 1500000, termMonths: 240 }} turnId="turn-2" />,
      ),
    );
    expect(screen.getByLabelText("Loan amount amount")).toBeTruthy();
    const amount = screen.getByLabelText("Loan amount amount") as HTMLInputElement;
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: "1750000" } });
    const button = screen.getByRole("button", {
      name: /Shortlist this quote/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});

describe("CreditCardLivePanel", () => {
  it("renders payoff options and stays settled after a balance move", () => {
    render(
      wrap(
        <CreditCardLivePanel
          initial={{ balanceZar: 20000, monthlyPaymentZar: 1500 }}
          turnId="turn-3"
        />,
      ),
    );
    expect(screen.getByLabelText("Card balance amount")).toBeTruthy();
    const balance = screen.getByLabelText("Card balance amount") as HTMLInputElement;
    fireEvent.focus(balance);
    fireEvent.change(balance, { target: { value: "30000" } });
    const button = screen.getByRole("button", {
      name: /Shortlist this quote/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});

describe("CreditCardLimitLivePanel", () => {
  it("renders limit options and stays settled after a limit move", () => {
    render(wrap(<CreditCardLimitLivePanel initial={{ desiredLimitZar: 30000 }} turnId="turn-4" />));
    expect(screen.getByLabelText("Card limit amount")).toBeTruthy();
    const limit = screen.getByLabelText("Card limit amount") as HTMLInputElement;
    fireEvent.focus(limit);
    fireEvent.change(limit, { target: { value: "50000" } });
    const button = screen.getByRole("button", {
      name: /Shortlist this quote/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});
