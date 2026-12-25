// @vitest-environment jsdom
// The derived next-move chips on a finished turn: they render only where the
// figures support a move, and a press sends a figure-free prompt through the
// refine channel a typed follow-up uses.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NextMoves } from "@/components/NextMoves";
import { DeskBusyScope } from "@/components/streaming-context";
import { REFINE_QUERY_EVENT } from "@/lib/refine-event";
import type { InlineSummary } from "@/lib/inline-result";

afterEach(cleanup);

const offer = (overrides = {}) => ({
  productId: "med-1",
  category: "medical" as const,
  provider: "Medihelp",
  name: "MedMove",
  monthlyZar: 2730,
  finePrintCatch: "No day-to-day benefit. Hospital-only cover.",
  rank: 1,
  ...overrides,
});

const summary = (
  offers: InlineSummary["offers"],
  best: InlineSummary["offers"][number],
): InlineSummary => ({
  offers,
  best,
  metrics: [],
  scenario: null,
  basis: "rank",
  count: offers.length,
});

describe("NextMoves", () => {
  it("renders nothing when the figures support no move", () => {
    const single = offer();
    const { container } = render(<NextMoves summary={summary([single], single)} />);
    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("group", { name: "Decision questions" })).toBeNull();
  });

  it("renders a chip per derived move and sends the prompt on press", () => {
    const best = offer({ attributes: { excessZar: 3500 } });
    const peer = offer({
      productId: "med-2",
      provider: "Bonitas",
      name: "BonStart",
      monthlyZar: 2810,
      rank: 2,
      attributes: { excessZar: 2000 },
    });
    const seen: string[] = [];
    const listener = (event: Event) => {
      seen.push((event as CustomEvent<{ promptText: string }>).detail.promptText);
    };
    window.addEventListener(REFINE_QUERY_EVENT, listener);
    try {
      render(<NextMoves summary={summary([best, peer], best)} />);
      expect(screen.getByText("Questions from this comparison")).toBeTruthy();
      const group = screen.getByRole("group", { name: "Decision questions" });
      const chips = group.querySelectorAll("button");
      expect(chips.length).toBeGreaterThanOrEqual(1);
      expect(chips.length).toBeLessThanOrEqual(2);
      fireEvent.click(chips[0]);
      expect(seen.length).toBe(1);
      // The prompt carries names, never figures.
      expect(seen[0]).not.toMatch(/\d/);
      expect(seen[0]).toMatch(/Medihelp MedMove/);
    } finally {
      window.removeEventListener(REFINE_QUERY_EVENT, listener);
    }
  });

  it("disables the chips while the desk is busy", () => {
    const best = offer({ attributes: { excessZar: 3500 } });
    const peer = offer({
      productId: "med-2",
      provider: "Bonitas",
      name: "BonStart",
      monthlyZar: 2810,
      rank: 2,
      attributes: { excessZar: 2000 },
    });
    const { unmount } = render(
      <DeskBusyScope busy>
        <NextMoves summary={summary([best, peer], best)} />
      </DeskBusyScope>,
    );
    const busyChip = screen
      .getByRole("group", { name: "Decision questions" })
      .querySelector("button");
    expect(busyChip?.hasAttribute("disabled")).toBe(true);
    unmount();
    // Outside a busy scope the same chip is live again.
    render(<NextMoves summary={summary([best, peer], best)} />);
    const liveChip = screen
      .getByRole("group", { name: "Decision questions" })
      .querySelector("button");
    expect(liveChip?.hasAttribute("disabled")).toBe(false);
  });
});
