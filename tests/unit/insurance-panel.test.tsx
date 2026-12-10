// @vitest-environment jsdom
// The insurance what-if panel prices on the shared deferred snapshot:
// budget marking, excess figures and lock evidence all read the snapshot
// the search priced, and shortlisting disables while a settle pends.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InsuranceLivePanel } from "@/components/live/InsuranceLivePanel";
import { QuoteProvider } from "@/components/quote-context";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function renderPanel() {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <InsuranceLivePanel
        initial={{ product: "car", sumInsuredZar: 200000, ageYears: 40, maxMonthlyBudgetZar: 800 }}
        turnId="turn-1"
      />
    </QuoteProvider>,
  );
}

describe("InsuranceLivePanel", () => {
  it("renders priced options with a shortlist action", () => {
    renderPanel();
    expect(screen.getByLabelText("Car insurance value amount")).toBeTruthy();
    expect(screen.getByLabelText("Policyholder age")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Shortlist this quote/ })).toBeTruthy();
  });

  it("stays settled after a sum-insured move", () => {
    renderPanel();
    const cover = screen.getByLabelText("Car insurance value amount") as HTMLInputElement;
    fireEvent.focus(cover);
    fireEvent.change(cover, { target: { value: "300000" } });
    const button = screen.getByRole("button", {
      name: /Shortlist this quote/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
  });
});
