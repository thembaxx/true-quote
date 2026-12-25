// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

describe("OnboardingFlow", () => {
  it("keeps each choice in its question without a duplicate brief", async () => {
    stubMatchMedia();
    render(<OnboardingFlow initial={null} onComplete={() => {}} onDismiss={() => {}} />);

    expect(screen.queryByRole("complementary", { name: "Your brief" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Medical aid/ }));
    expect(screen.getByRole("button", { name: /Medical aid/ }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.queryByText("Not chosen yet")).toBeNull();
    await waitFor(() =>
      expect((screen.getByRole("button", { name: "Continue" }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Which catch matters most to you?" }),
      ).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Network hospital restrictions" }));
    expect(
      screen
        .getByRole("button", { name: "Network hospital restrictions" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Check your details" })).toBeTruthy(),
    );
    expect(screen.queryByText(/Nothing is sent until you tap/)).toBeNull();
  });
});
