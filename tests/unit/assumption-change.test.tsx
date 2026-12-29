// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compareGpScenario } from "@/lib/gp-comparison";
import { GpComparison } from "@/components/DecisionTools";
import { InlineGpAdjustment } from "@/components/InlineGpAdjustment";
import { LimitInsight, useWorkingLimit } from "@/components/WorkingArea";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { MAX_GP_VISITS, gpBreakdown } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import type { InlineOffer } from "@/lib/inline-result";

const offers = MEDICAL_PLANS.map((plan) => ({
  productId: plan.id,
  provider: plan.scheme,
  name: plan.plan,
  category: "medical" as const,
  monthlyZar: 1000,
  finePrintCatch: plan.finePrintCatch,
}));

const plain = (text: string | null | undefined) => text?.replaceAll("\u00a0", " ");

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

function matchMobile() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe("GP assumption changes", () => {
  it("keeps the premium fixed and derives both care shares and total deltas in cents", () => {
    const change = compareGpScenario(offers[0], offers[1], 4, 9);
    expect(change).not.toBeNull();
    expect(change?.rows).toHaveLength(2);
    for (const row of change!.rows) {
      const offer = offers.find((offer) => offer.productId === row.productId)!;
      const before = gpBreakdown(offer, 4)!;
      const after = gpBreakdown(offer, 9)!;
      expect(row.premiumZar).toBe(before.premium);
      expect(row.beforeCareZar).toBe(before.care);
      expect(row.afterCareZar).toBe(after.care);
      expect(row.beforeTotalZar + (row.afterTotalZar - row.beforeTotalZar)).toBeCloseTo(
        row.afterTotalZar,
        2,
      );
      expect(row.afterTotalZar - row.beforeTotalZar).toBe(row.deltaCents / 100);
    }
    // Order is the requested pair, not rank, price or an incoming record order.
    expect(change?.rows.map((row) => row.productId)).toEqual([
      offers[0].productId,
      offers[1].productId,
    ]);
  });

  it("declines unchanged, invalid and unpriceable scenarios", () => {
    expect(compareGpScenario(offers[0], offers[1], 0, 0)).toBeNull();
    expect(compareGpScenario(offers[0], offers[1], 0, MAX_GP_VISITS + 1)).toBeNull();
    expect(compareGpScenario(offers[0], offers[1], 0, 1.5)).toBeNull();
    expect(
      compareGpScenario(offers[0], { ...offers[1], productId: "missing-plan" }, 0, 1),
    ).toBeNull();
  });

  it("shows the original GP share even when no prior count was recorded, then resets", () => {
    render(<ControlledGpPreview />);
    fireEvent.click(screen.getByRole("button", { name: /Compare yearly costs/ }));
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));

    const region = screen.getByRole("region", { name: "What changed" });
    expect(region.textContent).toContain("GP visits: 0 visits → 1 visit");
    expect(plain(region.textContent)).toContain(
      `Your GP share: ${formatZar(0)} → ${formatZar(gpBreakdown(offers[0], 1)!.care)}`,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset GP visits to 0" }));
    expect(screen.queryByRole("region", { name: "What changed" })).toBeNull();
    expect((screen.getByLabelText("GP visits per year") as HTMLInputElement).value).toBe("0");
  });

  it("starts a new baseline when the second plan changes", async () => {
    matchMobile();
    render(<GpComparison offers={offers} />);
    const picker = screen.getByRole("group", { name: "GP comparison pair" });
    const stepper = screen.getByRole("group", { name: "Yearly care counts" });
    fireEvent.click(within(stepper).getByRole("button", { name: "Increase gp visits a year" }));
    fireEvent.change(within(picker).getByLabelText("GP plan 2"), {
      target: { value: offers[2].productId },
    });
    expect(within(stepper).getByLabelText("GP visits per year")).toHaveProperty("value", "1");
    await waitFor(() => expect(screen.queryByRole("region", { name: "What changed" })).toBeNull());

    fireEvent.click(within(stepper).getByRole("button", { name: "Increase gp visits a year" }));

    const change = await screen.findByRole("region", { name: "What changed" });
    expect(change.textContent).toContain(offers[2].name);
    expect(change.textContent).not.toContain(offers[1].name);
    expect(change.textContent).toContain("GP visits: 1 visit → 2 visits");
    fireEvent.click(screen.getByRole("button", { name: "Reset to 1 visit" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "What changed" })).toBeNull());
    expect((within(picker).getByLabelText("GP plan 2") as HTMLSelectElement).value).toBe(
      offers[2].productId,
    );
  });
});

function ControlledGpPreview() {
  const [visits, setVisits] = useState(0);
  return (
    <InlineGpAdjustment
      offers={offers}
      best={offers[0]}
      initial={visits}
      onVisitsChange={setVisits}
    />
  );
}

function BudgetHarness() {
  const work = useWorkingLimit("truequote.test.assumption-budget");
  return (
    <>
      <button type="button" onClick={() => work.apply("0")}>
        Apply zero limit
      </button>
      <button type="button" onClick={() => work.apply("5000")}>
        Apply higher limit
      </button>
      <button type="button" onClick={() => work.apply("3000")}>
        Apply lower limit
      </button>
      <LimitInsight scope="truequote.test.assumption-budget" offers={budgetOffers} />
    </>
  );
}

const budgetOffers: InlineOffer[] = [0, 1, 2]
  .map((i) => ({ ...INSURANCE_PLANS[0], id: "budget-" + i }))
  .map((plan, index) => ({
    productId: plan.id,
    category: "insurance",
    provider: plan.provider,
    name: plan.id,
    monthlyZar: (index + 1) * 2000,
    finePrintCatch: plan.finePrintCatch,
  }));

describe("budget assumption changes", () => {
  it("shows the previous limit, how many offers then fit, and the current result", () => {
    render(<BudgetHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Apply zero limit" }));
    expect(
      screen.getByText("Before this limit, all 3 monthly payments were included."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apply higher limit" }));
    expect(plain(screen.getByLabelText("Budget change").textContent)).toContain(
      "Monthly limit: R0 → R5 000",
    );
    expect(screen.getByText("Before this limit, 0 of 3 monthly payments fit.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Apply lower limit" }));

    const change = screen.getByLabelText("Budget change");
    expect(screen.queryByText(/null.*monthly payments fit/)).toBeNull();
    expect(plain(change.textContent)).toContain("Monthly limit: R5 000 → R3 000");
    expect(change.textContent).toContain("Before this limit, 2 of 3 monthly payments fit.");
    expect(plain(change.textContent)).toContain("1 of 3 monthly payments fit R3 000");
    expect(change.textContent).toContain("The limit does not change provider prices.");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.queryByText(/Before this limit/)).toBeNull();
    expect(plain(screen.getByLabelText("Budget change").textContent)).toContain(
      "2 of 3 monthly payments fit R5 000",
    );
  });
});
