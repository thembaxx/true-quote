// @vitest-environment jsdom
// The main comparison card keeps its native table inside a named, focusable
// horizontal scroll region, matching the saved-quotes matrix.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareTableCard } from "@/components/cards/CompareTableCard";

function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CompareTableCard scroll region", () => {
  it("keeps the native table inside a named, focusable horizontal scroll region", () => {
    render(
      <CompareTableCard
        category="medical"
        productIds={["bonitas-bonstart-plus", "medihelp-medmove"]}
      />,
    );

    const region = screen.getByRole("region", {
      name: /Attribute comparison of the priced offers/,
    });
    expect(region.tabIndex).toBe(0);
    const table = within(region).getByRole("table", {
      name: "Attribute comparison of the priced offers",
    });
    expect(table.tagName).toBe("TABLE");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
  });
});
