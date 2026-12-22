// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareTableCard } from "@/components/cards/CompareTableCard";
import { STAGGER_FAST } from "@/lib/motion";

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

describe("CompareTableCard deductible and co-payment comparison", () => {
  it("sets the excess of each insurance option side-by-side and marks the lowest", () => {
    render(
      <CompareTableCard
        category="insurance"
        productIds={["outsurance-car", "santam-car", "naked-car"]}
      />,
    );

    const region = screen.getByRole("region", {
      name: "Deductibles and co-payments compared side-by-side",
    });
    expect(within(region).getAllByText("Excess per claim").length).toBeGreaterThan(0);
    expect(within(region).getAllByText(/R2\s*500/).length).toBeGreaterThan(0);
    expect(within(region).getAllByText(/R2\s*000/).length).toBeGreaterThan(0);
    const lowest = within(region).getAllByText("Lowest");
    expect(lowest).toHaveLength(1);
    expect(lowest[0].closest("li")?.textContent).toContain("Santam");
    expect(region.querySelectorAll("[data-charge-column]")).toHaveLength(3);
  });

  it("sets medical co-payments side-by-side and never reads a missing rand amount as R0", () => {
    render(
      <CompareTableCard
        category="medical"
        productIds={["bonitas-bonstart-plus", "discovery-essential-smart", "medihelp-medmove"]}
      />,
    );

    const region = screen.getByRole("region", {
      name: "Deductibles and co-payments compared side-by-side",
    });
    expect(within(region).getAllByText("Hospital admission co-payment").length).toBeGreaterThan(0);
    expect(within(region).getAllByText("GP co-payment").length).toBeGreaterThan(0);
    expect(within(region).getAllByText("Specialist co-payment").length).toBeGreaterThan(0);
    // Bonitas and Discovery publish an admission co-payment; Medihelp does not.
    expect(within(region).getAllByText(/R1\s*290/).length).toBeGreaterThan(0);
    expect(within(region).getAllByText(/R8\s*050/).length).toBeGreaterThan(0);
    expect(within(region).getAllByText("Not published").length).toBeGreaterThan(0);
    expect(within(region).queryByText("R0")).toBeNull();
  });

  it("deals its comparison columns in on the 55ms stagger", () => {
    const { container } = render(
      <CompareTableCard
        category="insurance"
        productIds={["outsurance-car", "santam-car", "naked-car"]}
      />,
    );
    const delays = [...container.querySelectorAll("[data-charge-column]")].map((column) =>
      Number(column.getAttribute("data-entrance-delay")),
    );
    expect(delays).toEqual([0, STAGGER_FAST, 2 * STAGGER_FAST]);
  });

  it("collapses the column stagger to 0 under reduced motion", () => {
    const { container } = render(
      <MotionConfig reducedMotion="always">
        <CompareTableCard
          category="insurance"
          productIds={["outsurance-car", "santam-car", "naked-car"]}
        />
      </MotionConfig>,
    );
    const delays = [...container.querySelectorAll("[data-charge-column]")].map((column) =>
      Number(column.getAttribute("data-entrance-delay")),
    );
    expect(delays).toEqual([0, 0, 0]);
  });
});
