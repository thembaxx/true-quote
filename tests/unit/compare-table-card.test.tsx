// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
  it("shares terms between stacked descriptions and the wide table", () => {
    render(
      <CompareTableCard
        category="medical"
        productIds={["bonitas-bonstart-plus", "medihelp-medmove"]}
      />,
    );

    const region = screen.getByRole("region", {
      name: /Attribute comparison of the priced offers/,
    });
    expect(region.innerHTML).not.toContain("min-w-[30rem]");
    expect(region.querySelectorAll("dl")).toHaveLength(2);
    const focus = within(screen.getByRole("region", { name: "Compare one term" }));
    expect(focus.getByText("99%")).toBeTruthy();
    fireEvent.click(focus.getByRole("button", { name: "Term to compare" }));
    fireEvent.click(screen.getByRole("option", { name: "GP cover" }));
    expect(focus.getByText("89%")).toBeTruthy();
    expect(focus.getByText("81%")).toBeTruthy();
    expect(focus.queryByText("99%")).toBeNull();
    const toggle = screen.getByRole("button", { name: /Differences only|All terms/ });
    const before = region.querySelectorAll("dd").length;
    fireEvent.click(toggle);
    expect(region.querySelectorAll("dd").length).not.toBe(before);
    expect(region.querySelectorAll("dd").length).toBe(region.querySelectorAll("td").length);
    const table = within(region).getByRole("table", {
      name: "Attribute comparison of the priced offers",
    });
    expect(table.tagName).toBe("TABLE");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
  });
});
