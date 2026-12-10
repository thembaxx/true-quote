// @vitest-environment jsdom
// The household what-if panel prices on a deferred snapshot: controls bind
// immediate values, totals/detail rows/lock evidence read the snapshot the
// household engine priced, and shortlisting disables while a settle pends.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HouseholdLivePanel } from "@/components/live/HouseholdLivePanel";
import { QuoteProvider } from "@/components/quote-context";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function renderPanel() {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <HouseholdLivePanel
        initial={{
          children: 1,
          adults: 2,
          monthlyBudgetZar: 8000,
          insurance: { product: "car", sumInsuredZar: 200000, ageYears: 40 },
          loan: { principalZar: 50000, termMonths: 24 },
        }}
        turnId="turn-1"
      />
    </QuoteProvider>,
  );
}

describe("HouseholdLivePanel", () => {
  it("renders the priced lines and one shortlist action per line", () => {
    renderPanel();
    expect(screen.getByLabelText("Cover amount amount")).toBeTruthy();
    expect(screen.getByLabelText("Loan amount amount")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /Shortlist this quote/ }).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it("stays settled after a cover slider move", () => {
    renderPanel();
    const cover = screen.getByLabelText("Cover amount amount") as HTMLInputElement;
    fireEvent.focus(cover);
    fireEvent.change(cover, { target: { value: "250000" } });
    const buttons = screen.getAllByRole("button", { name: /Shortlist this quote/ });
    expect(buttons.every((button) => !(button as HTMLButtonElement).disabled)).toBe(true);
  });
});
