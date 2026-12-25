// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import type { DeckCardRow } from "@/components/deck-context";
import { PlanCompareDrawer } from "@/components/cards/PlanCompareDrawer";
import {
  buildComparisonMatrix,
  comparePlansShareText,
  MAX_COMPARE_PLANS,
} from "@/lib/compare-plans";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_PLANS: DeckCardRow[] = [
  {
    productId: "p1",
    category: "medical",
    provider: "Scheme One",
    name: "Core",
    monthlyZar: 1800,
    annualFigureZar: 21600,
    finePrintCatch: "Network hospitals only.",
    tier: "hospital-only",
    gpCopayZar: 200,
    admissionCoverPct: 100,
  },
  {
    productId: "p2",
    category: "medical",
    provider: "Scheme Two",
    name: "Saver",
    monthlyZar: 2200,
    annualFigureZar: 26400,
    finePrintCatch: "Co-payment on specialists.",
    tier: "saver",
    gpCopayZar: 0,
    admissionCoverPct: 100,
  },
  {
    productId: "p3",
    category: "medical",
    provider: "Scheme Three",
    name: "Plus",
    monthlyZar: 2800,
    annualFigureZar: 33600,
    finePrintCatch: "Waiting period of 3 months.",
    tier: "comprehensive",
    gpCopayZar: 0,
    admissionCoverPct: 100,
  },
  {
    productId: "p4",
    category: "medical",
    provider: "Scheme Four",
    name: "Max",
    monthlyZar: 3400,
    annualFigureZar: 40800,
    finePrintCatch: "Annual threshold applies.",
    tier: "comprehensive",
    admissionCoverPct: 100,
  },
  {
    productId: "p5",
    category: "medical",
    provider: "Scheme Five",
    name: "Extra",
    monthlyZar: 3900,
    annualFigureZar: 46800,
    finePrintCatch: "Designated providers only.",
    tier: "comprehensive",
    admissionCoverPct: 100,
  },
];

describe("buildComparisonMatrix", () => {
  it("identifies lowest price, computes exact deltas, and pins catches", () => {
    const matrix = buildComparisonMatrix(SAMPLE_PLANS.slice(0, 3), "monthly", false);
    expect(matrix.cadence).toBe("monthly");
    expect(matrix.priceRow.isLowest).toEqual([true, false, false]);
    expect(matrix.priceRow.deltasFromLowest[0]).toBe("");
    expect(matrix.priceRow.deltasFromLowest[1]).toMatch(/400/);
    expect(matrix.priceRow.deltasFromLowest[2]).toMatch(/1.?000/);
    expect(matrix.catches).toEqual([
      "Network hospitals only.",
      "Co-payment on specialists.",
      "Waiting period of 3 months.",
    ]);
  });

  it("hides identical attribute rows when diffOnly is true while preserving source", () => {
    const full = buildComparisonMatrix(SAMPLE_PLANS.slice(0, 3), "monthly", false);
    const diff = buildComparisonMatrix(SAMPLE_PLANS.slice(0, 3), "monthly", true);
    expect(full.rows.some((r) => r.key === "admissionCoverPct")).toBe(true);
    expect(diff.rows.some((r) => r.key === "admissionCoverPct")).toBe(false);
    expect(diff.rows.some((r) => r.key === "tier")).toBe(true);
    expect(diff.rows.some((r) => r.key === "source")).toBe(true);
    expect(diff.hiddenIdenticalCount).toBe(1);
  });

  it("falls back to monthly if any selected plan lacks an annual figure", () => {
    const mixed = [SAMPLE_PLANS[0], { ...SAMPLE_PLANS[1], annualFigureZar: undefined }];
    const matrix = buildComparisonMatrix(mixed, "annual", false);
    expect(matrix.comparableAnnual).toBe(false);
    expect(matrix.cadence).toBe("monthly");
  });

  it("builds catch-first share text for selected plans", () => {
    const text = comparePlansShareText(SAMPLE_PLANS.slice(0, 2), "monthly");
    expect(text).toContain("Side-by-side comparison (2 plans)");
    expect(text).toContain("The catch: Network hospitals only.");
    expect(text).toContain("(lowest here)");
    expect(text).toContain("Indicative amounts only.");
  });
});

function DrawerHarness({ initialIds }: { initialIds: string[] }) {
  const [ids, setIds] = useState(initialIds);
  const selected = ids
    .map((id) => SAMPLE_PLANS.find((p) => p.productId === id))
    .filter((p): p is DeckCardRow => Boolean(p));
  return (
    <PlanCompareDrawer
      open
      onClose={() => {}}
      selectedPlans={selected}
      availablePlans={SAMPLE_PLANS}
      onRemove={(id) => setIds((prev) => prev.filter((item) => item !== id))}
      onAdd={(id) =>
        setIds((prev) =>
          prev.includes(id) || prev.length >= MAX_COMPARE_PLANS ? prev : [...prev, id],
        )
      }
      onClear={() => setIds([])}
    />
  );
}

describe("PlanCompareDrawer", () => {
  it("contrasts up to four plans, hides Add picker at cap, and supports add/remove/diff/cadence", async () => {
    render(<DrawerHarness initialIds={["p1", "p2", "p3", "p4"]} />);

    expect(screen.getByText("Compare plans (4 of 4)")).toBeTruthy();
    expect(screen.getByText("Network hospitals only.")).toBeTruthy();
    expect(screen.getByText("Annual threshold applies.")).toBeTruthy();
    expect(screen.queryByLabelText("Add another plan to compare")).toBeNull();

    // Switch to differences only
    fireEvent.click(screen.getByRole("button", { name: "Differences only" }));
    expect(screen.getByText(/Hiding 1 identical row/)).toBeTruthy();
    expect(screen.getByText("Network hospitals only.")).toBeTruthy();

    // Toggle annual cadence
    fireEvent.click(screen.getByRole("button", { name: "Annual" }));
    expect(screen.getByText(/Lowest here \/ year/)).toBeTruthy();

    // Remove one plan -> add picker appears again
    fireEvent.click(screen.getByRole("button", { name: "Remove Scheme Four Max from comparison" }));
    expect(screen.getByText("Compare plans (3 of 4)")).toBeTruthy();
    const select = screen.getByLabelText("Add another plan to compare") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "p5" } });
    expect(screen.getByText("Compare plans (4 of 4)")).toBeTruthy();
    expect(screen.getByText("Designated providers only.")).toBeTruthy();

    // Copy summary
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "Copy summary" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain("Side-by-side comparison (4 plans)");
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy());
  });

  it("shows empty guidance and quick-add buttons when fewer than two plans remain", () => {
    render(<DrawerHarness initialIds={["p1", "p2"]} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Scheme Two Saver from comparison" }),
    );
    expect(screen.getByText("Select at least two plans to compare side by side.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Scheme Two Saver/i }));
    expect(screen.getByText("Compare plans (2 of 4)")).toBeTruthy();
  });
});
