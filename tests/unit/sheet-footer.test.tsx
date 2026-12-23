// @vitest-environment jsdom
// The pinned action stays outside the scroller, and reopening restores reading position.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sheet } from "@/components/ui/Sheet";

function stubMatchMedia() {
  window.matchMedia = vi.fn(() => ({
    matches: false,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia;
}

describe("Sheet content and footer", () => {
  it("keeps the footer outside the scrollable content", async () => {
    stubMatchMedia();
    render(
      <Sheet open onClose={() => {}} title="Test sheet" footer={<button>Done</button>}>
        <p>Sheet body</p>
      </Sheet>,
    );
    const scroller = document.querySelector("[data-sheet-scroll]") as HTMLElement;
    await waitFor(() =>
      expect(scroller.contains(screen.getByRole("button", { name: "Done" }))).toBe(false),
    );
  });

  it("restores the saved reading position when reopened", async () => {
    stubMatchMedia();
    const { rerender } = render(
      <Sheet open onClose={() => {}} title="Test sheet">
        Body
      </Sheet>,
    );
    const scroller = document.querySelector("[data-sheet-scroll]") as HTMLElement;
    scroller.scrollTop = 120;
    fireEvent.scroll(scroller);
    rerender(
      <Sheet open={false} onClose={() => {}} title="Test sheet">
        Body
      </Sheet>,
    );
    rerender(
      <Sheet open onClose={() => {}} title="Test sheet">
        Body
      </Sheet>,
    );
    await waitFor(() => {
      expect((document.querySelector("[data-sheet-scroll]") as HTMLElement).scrollTop).toBe(120);
    });
  });
});
