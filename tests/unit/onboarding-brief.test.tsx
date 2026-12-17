// @vitest-environment jsdom
// The onboarding "Your brief" aside restates only what is already chosen on
// screen, so it updates as the reader walks the setup and never promises a
// price or sends anything early.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OnboardingFlow } from "@/components/OnboardingFlow";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(() => ({
    matches: false,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("OnboardingFlow live brief", () => {
  it("tracks category, priority and catches across the steps", async () => {
    stubMatchMedia();
    render(<OnboardingFlow initial={null} onComplete={() => {}} onDismiss={() => {}} />);

    const brief = screen.getByRole("complementary", { name: "Your brief" });
    expect(within(brief).getByText("Not chosen yet")).toBeTruthy();
    expect(within(brief).getByText("Pick a category to see the catches.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Medical aid/ }));

    expect(within(brief).getByText("Medical aid")).toBeTruthy();
    expect(within(brief).getByText("Medical aid · 2 adults · 2 children")).toBeTruthy();
    expect(within(brief).getByText("Lowest monthly premium")).toBeTruthy();
    expect(
      within(brief).getByText("None picked yet. Every card still shows its catch first."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Which catch matters most to you?" }),
      ).toBeTruthy(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Network hospital restrictions" }));
    expect(within(brief).getByText("Network hospital restrictions")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Check your details" })).toBeTruthy(),
    );
    expect(within(brief).getByText("Network hospital restrictions")).toBeTruthy();
    expect(
      within(brief).getByText(/Nothing is sent until you tap Show side-by-side quotes/),
    ).toBeTruthy();
  });
});
