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

describe("full-year handoff eligibility", () => {
  afterEach(cleanup);

  it("offers the rerun for an eligible pair only after the count is edited", () => {
    const offers = [offer("bonitas-bonstart-plus"), offer("medihelp-medmove")];
    const onRerun = vi.fn();
    render(
      <InlineGpAdjustment
        offers={offers}
        best={offers[0]}
        initial={4}
        recorded={4}
        adaptive
        annualInputs={annualInputs}
        onRerunAnnual={onRerun}
        turnId="handoff-test"
      />,
    );
    // Untouched: the recorded count is shown, so there is nothing to reprice.
    expect(screen.queryByRole("button", { name: "Recalculate the full year" })).toBeNull();
    // Editing the count makes the eligible rerun offer visible.
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    const rerun = screen.getByRole("button", { name: "Recalculate the full year" });
    expect(rerun).toBeTruthy();
    fireEvent.click(rerun);
    expect(onRerun).toHaveBeenCalledTimes(1);
    // The dispatched request carries the edited count and the confirmed inputs.
    expect(onRerun.mock.calls[0][0]).toContain("- gpVisitsPerYear: 5");
    expect(onRerun.mock.calls[0][0]).toContain("- children: 2");
  });

  it("hides the rerun when the adaptive view is off", () => {
    const offers = [offer("bonitas-bonstart-plus"), offer("medihelp-medmove")];
    const onRerun = vi.fn();
    render(
      <InlineGpAdjustment
        offers={offers}
        best={offers[0]}
        initial={4}
        recorded={4}
        adaptive={false}
        annualInputs={annualInputs}
        onRerunAnnual={onRerun}
        turnId="handoff-off"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    expect(screen.queryByRole("button", { name: "Recalculate the full year" })).toBeNull();
    expect(onRerun).not.toHaveBeenCalled();
  });
});