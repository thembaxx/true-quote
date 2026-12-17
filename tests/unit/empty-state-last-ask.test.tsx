// @vitest-environment jsdom
// The entry fast path (flexibility P4): a returning reader's last ask is
// offered back as a fill-not-send row, so carried details stay visible and
// editable; with no remembered ask the entry surface is unchanged.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmptyState } from "@/components/EmptyState";
import { FILL_INTENT_EVENT, type FillIntentDetail } from "@/lib/refine-event";

/** jsdom has no matchMedia; motion helpers query it to render. */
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
});

const ASK = "Compare car cover for a car worth R250 000.";

describe("EmptyState last ask", () => {
  it("offers the last comparison and fills the composer without sending", () => {
    stubMatchMedia();
    const filled: string[] = [];
    const onFill = (event: Event) => {
      filled.push((event as CustomEvent<FillIntentDetail>).detail.promptText);
    };
    window.addEventListener(FILL_INTENT_EVENT, onFill);
    try {
      render(
        <EmptyState lastAsk={ASK} composer={<textarea aria-label="What are you comparing?" />} />,
      );
      fireEvent.click(screen.getByRole("button", { name: /Your last comparison/ }));
      expect(filled).toEqual([ASK]);
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, onFill);
    }
  });

  it("offers optional defaults as an explicit tap, never auto-opened", () => {
    stubMatchMedia();
    const onSetDefaults = vi.fn();
    render(
      <EmptyState
        composer={<textarea aria-label="What are you comparing?" />}
        onSetDefaults={onSetDefaults}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Set defaults first/ }));
    expect(onSetDefaults).toHaveBeenCalledTimes(1);
  });

  it("shows no fast-path row without a remembered ask", () => {
    stubMatchMedia();
    render(<EmptyState composer={<textarea aria-label="What are you comparing?" />} />);
    expect(screen.queryByRole("button", { name: /Your last comparison/ })).toBeNull();
  });

  it("puts the real rate-table specimen beside the entry choices", () => {
    stubMatchMedia();
    render(<EmptyState composer={<textarea aria-label="What are you comparing?" />} />);
    expect(screen.getByRole("complementary", { name: "Rate-table specimen" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Example comparisons" })).toBeTruthy();
  });
});
