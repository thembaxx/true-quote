// @vitest-environment jsdom
// The flag-gated shortlist duel inside the compare shelf: Keep and Pass step
// through one same-category group, the closing panel repeats only kept
// snapshot fields in the reader's own words, and with the flag off the shelf
// is unchanged.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareSavedSheet } from "@/components/CompareSavedSheet";
import { QuoteProvider } from "@/components/quote-context";
import { formatZar } from "@/lib/engine/money";
import { groupSavedQuotes, type SavedQuote } from "@/lib/saved-quotes";

const SAVER_CATCH = "Saver excess applies before cover starts.";
const MIDDLE_CATCH = "Middle plan catch stays verbatim here.";
const TOP_CATCH = "Top plan excludes day procedures.";

const QUOTES: SavedQuote[] = [
  {
    productId: "saver",
    category: "medical",
    provider: "Alpha Health",
    name: "Saver Plan",
    monthlyZar: 1000,
    finePrintCatch: SAVER_CATCH,
    riskLabel: "Over a year",
    riskZar: 12000,
    savedAt: 3000,
  },
  {
    productId: "middle",
    category: "medical",
    provider: "Beta Health",
    name: "Middle Plan",
    monthlyZar: 1500,
    finePrintCatch: MIDDLE_CATCH,
    riskLabel: "Over a year",
    riskZar: 18000,
    savedAt: 2000,
  },
  {
    productId: "top",
    category: "medical",
    provider: "Gamma Health",
    name: "Top Plan",
    monthlyZar: 2000,
    finePrintCatch: TOP_CATCH,
    riskLabel: "Over a year",
    riskZar: 24000,
    savedAt: 1000,
  },
];

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      }) as unknown,
  );
}

function renderShelf() {
  return render(
    <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
      <CompareSavedSheet
        open
        onClose={() => {}}
        total={QUOTES.length}
        groups={groupSavedQuotes(QUOTES)}
        onRemove={() => {}}
        onClear={() => {}}
        onReopen={() => {}}
      />
    </QuoteProvider>,
  );
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  delete process.env.NEXT_PUBLIC_BET_DUEL;
});

describe("ShortlistDuel", () => {
  it("steps with Keep and Pass, then names the one kept quote and its catch verbatim", () => {
    process.env.NEXT_PUBLIC_BET_DUEL = "1";
    renderShelf();

    fireEvent.click(screen.getByRole("button", { name: "Decide one by one" }));
    expect(screen.getByText("Quote 1 of 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    expect(screen.getByText("Quote 2 of 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.getByText("Quote 3 of 3")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pass" }));

    expect(screen.getByText("You kept Middle Plan.")).toBeTruthy();
    expect(screen.getAllByText("Beta Health").length).toBeGreaterThan(0);
    expect(screen.getAllByText(MIDDLE_CATCH).length).toBeGreaterThan(0);
    const body = document.body.textContent ?? "";
    expect(body).toContain(formatZar(1500));
    expect(body).toContain(formatZar(18000));
    expect(body).not.toContain("winner");
    expect(
      screen.getByText(
        "Shortlisting records your choice. It is not an application and final terms sit with the provider.",
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(screen.getByText("Quote 1 of 3")).toBeTruthy();
  });

  it("names every kept quote when all but one are kept, with no ranking language", () => {
    process.env.NEXT_PUBLIC_BET_DUEL = "1";
    renderShelf();

    fireEvent.click(screen.getByRole("button", { name: "Decide one by one" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    fireEvent.click(screen.getByRole("button", { name: "Pass" }));

    expect(screen.getByText("You kept Saver Plan.")).toBeTruthy();
    expect(screen.getByText("You kept Middle Plan.")).toBeTruthy();
    expect(screen.queryByText("You kept Top Plan.")).toBeNull();
    expect(document.body.textContent ?? "").not.toContain("winner");
    expect(document.body.textContent ?? "").not.toContain("best");
  });

  it("reports plainly when every quote is passed", () => {
    process.env.NEXT_PUBLIC_BET_DUEL = "1";
    renderShelf();

    fireEvent.click(screen.getByRole("button", { name: "Decide one by one" }));
    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    fireEvent.click(screen.getByRole("button", { name: "Pass" }));

    expect(screen.getByText("You passed every quote. Nothing was shortlisted.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Restart" })).toBeTruthy();
  });

  it("shows no duel UI when the flag is off", () => {
    renderShelf();
    expect(screen.queryByRole("button", { name: "Decide one by one" })).toBeNull();
    expect(screen.queryByText(/Quote 1 of 3/)).toBeNull();
    // The shelf itself is unchanged: the saved cards still render.
    expect(screen.getAllByText("Saver Plan").length).toBeGreaterThan(0);
  });
});
