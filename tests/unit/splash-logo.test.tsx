// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SplashLogo } from "@/components/SplashLogo";

let reduced = false;

beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  reduced = false;
  vi.useRealTimers();
});

function renderSplash(show = true, reducedMotion = false) {
  reduced = reducedMotion;
  render(<SplashLogo show={show} />);
  reduced = false;
  return screen.getByTestId("splash");
}

describe("SplashLogo", () => {
  it("renders the mark, wordmark and badge while showing", () => {
    const splash = renderSplash();
    expect(splash.getAttribute("aria-hidden")).toBe("true");
    screen.getByText("QuoteDesk");
    screen.getByText("ClearCompare SA");
    expect(document.querySelector("svg")).not.toBeNull();
  });

  it("renders nothing when hidden, so nothing intercepts input", () => {
    render(<SplashLogo show={false} />);
    expect(document.querySelector("[data-splash-logo]")).toBeNull();
    expect(screen.queryByText("QuoteDesk")).toBeNull();
  });

  it("keeps the decorative layer off the focus/tab order", () => {
    renderSplash();
    const focusable = splashFocusable();
    expect(focusable).toHaveLength(0);
    expect(document.querySelector("[data-splash-logo]")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("still renders the mark and wordmark under reduced motion", () => {
    const splash = renderSplash(true, true);
    expect(splash.getAttribute("aria-hidden")).toBe("true");
    screen.getByText("QuoteDesk");
    screen.getByText("ClearCompare SA");
  });

  it("never intercepts a tap on the overlay (pointer events stay off)", () => {
    renderSplash();
    const overlay = document.querySelector<HTMLElement>("[data-splash-logo]");
    expect(overlay?.style.pointerEvents).toBe("none");
    // A touch on the decorative layer must not reach a handler attached to it
    // as a gesture; the layer is purely presentational.
    expect(
      Array.from(
        document.querySelectorAll<HTMLElement>(
          "button, [href], input, select, textarea, [tabindex]",
        ),
      ).every((el) => el.closest("[data-splash-logo]") === null),
    ).toBe(true);
  });
});

function splashFocusable(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
    ),
  ).filter((el) => el.offsetParent !== null || el.getAttribute("aria-hidden") !== "true");
}
