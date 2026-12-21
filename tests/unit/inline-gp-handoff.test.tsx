// @vitest-environment jsdom
// The full-year handoff is gated by annualEligibility: the rerun offer (the
// visible eligibility claim) appears only for a pair that is both known and
// present in this result set, and only once the count has actually been edited.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InlineGpAdjustment } from "@/components/InlineGpAdjustment";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import type { AnnualRerunInputs } from "@/lib/annual-handoff";
import type { InlineOffer } from "@/lib/inline-result";

function offer(productId: string): InlineOffer {
  const plan = MEDICAL_PLANS.find((p) => p.id === productId)!;
  return {
    productId,
    category: "medical",
    provider: plan.scheme,
    name: plan.plan,
    monthlyZar: 1000,
    finePrintCatch: plan.finePrintCatch,
  };
}

const annualInputs: AnnualRerunInputs = {
  children: 2,
  adults: 2,
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 2,
  admissionsPerYear: 0,
};

import { GpSession, AnnualResult } from "@/components/GpSession";
import { GpComparison } from "@/components/DecisionTools";
const plans = [
  offer("bonitas-bonstart-plus"),
  offer("medihelp-medmove"),
  offer(
    MEDICAL_PLANS.find((p) => !["bonitas-bonstart-plus", "medihelp-medmove"].includes(p.id))!.id,
  ),
];
function mount(enabled = true) {
  const send = vi.fn(() => true);
  render(
    <GpSession
      enabled={enabled}
      turnId="original"
      offers={plans}
      inputs={annualInputs}
      recorded={4}
      send={send}
    >
      <InlineGpAdjustment
        best={plans[0]}
        offers={plans}
        initial={4}
        recorded={4}
        adaptive={enabled}
      />
      {enabled && <GpComparison offers={plans} />}
    </GpSession>,
  );
  return send;
}
describe("GP session", () => {
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
  });
  it("keeps optional GP controls folded until requested and restores nonzero visits", () => {
    const preview = (initial: number) => (
      <InlineGpAdjustment
        best={plans[0]}
        offers={plans}
        initial={initial}
        onVisitsChange={vi.fn()}
      />
    );
    const view = render(preview(0));
    const toggle = screen.getByRole("button", { name: /Compare yearly costs/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByLabelText("GP visits per year")).toBeTruthy();
    view.unmount();
    render(preview(4));
    expect(
      screen.getByRole("button", { name: /Compare yearly costs/ }).getAttribute("aria-expanded"),
    ).toBe("true");
    expect((screen.getByLabelText("GP visits per year") as HTMLInputElement).value).toBe("4");
  });
  it("requires an explicit alternative and shares the count", () => {
    const send = mount();
    expect(screen.getByText("Choose a second plan to compare GP costs.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("GP plan 2"), { target: { value: plans[2].productId } });
    expect(screen.queryByText("Review full-year inputs")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    expect(screen.getByText("GP visits per year · 5")).toBeTruthy();
    fireEvent.click(screen.getByText("Review full-year inputs"));
    fireEvent.click(screen.getByText("Recalculate the full year"));
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "original",
        ids: [plans[0].productId, plans[2].productId],
        visits: 5,
        revision: 1,
      }),
    );
    fireEvent.click(screen.getByText("Reset to 4 visits"));
    expect(screen.getByText("GP visits per year · 4")).toBeTruthy();
  });
  it("restores the chosen pair and draft after reopening", () => {
    mount();
    fireEvent.change(screen.getByLabelText("GP plan 2"), { target: { value: plans[2].productId } });
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    cleanup();
    mount();
    expect((screen.getByLabelText("GP plan 2") as HTMLSelectElement).value).toBe(
      plans[2].productId,
    );
    expect(screen.getByText("GP visits per year · 5")).toBeTruthy();
  });
  it("keeps reruns off when disabled", () => {
    const send = mount(false);
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    expect(screen.queryByText("Review full-year inputs")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
  it("keeps identity after reordering and names missing results", () => {
    const request = {
      source: "original",
      ids: [plans[0].productId, plans[2].productId] as [string, string],
      visits: 5,
      revision: 1,
      requestId: crypto.randomUUID(),
    };
    const offers = plans.map((o, i) => ({ ...o, annualTotalZar: 100 + i })).reverse();
    const view = render(<AnnualResult request={request} count={5} offers={offers} />);
    expect(view.container.textContent).toMatch(/R100.*R102/);
    view.rerender(<AnnualResult request={request} count={5} offers={offers.slice(1)} />);
    expect(view.container.textContent).toContain("outside the returned results");
    expect(view.container.textContent).not.toContain("R101");
  });
});
