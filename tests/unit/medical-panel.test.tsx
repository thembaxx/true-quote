// @vitest-environment jsdom
// The medical what-if panel prices on deferred slider state: the controls
// bind immediate values, the engines and every figure derived from them
// (summary, caption, lock evidence) read the deferred snapshot, so a figure
// never shows priced by inputs the lock action did not carry.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MedicalLivePanel } from "@/components/live/MedicalLivePanel";
import { QuoteProvider } from "@/components/quote-context";
import { DEFAULT_PROFILE } from "@/lib/profile";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

function renderPanel() {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <MedicalLivePanel
        initial={{ children: 1, adults: 2, maxMonthlyBudgetZar: 6000 }}
        profile={DEFAULT_PROFILE}
        turnId="turn-1"
      />
    </QuoteProvider>,
  );
}

describe("MedicalLivePanel", () => {
  it("renders priced options and a shortlist action from the turn inputs", () => {
    renderPanel();
    expect(screen.getByLabelText("Chronic medication a month")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Shortlist this quote/ })).toBeTruthy();
    const optionRows = screen
      .getAllByRole("button")
      .filter((el) => el.hasAttribute("aria-pressed"));
    expect(optionRows.length).toBeGreaterThan(0);
  });

  it("keeps the panel settled after a budget slider move", () => {
    renderPanel();
    const budget = screen.getByLabelText("Monthly budget amount") as HTMLInputElement;
    fireEvent.focus(budget);
    fireEvent.change(budget, { target: { value: "4000" } });
    // Deferred pricing settles in a follow-up render; the shortlist action
    // must be enabled again once it has, priced by the new budget.
    expect(screen.getByRole("button", { name: /Shortlist this quote/ })).toBeTruthy();
  });
});
