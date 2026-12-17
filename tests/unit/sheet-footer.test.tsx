// @vitest-environment jsdom
// The sheet's pinned footer sits outside the scroll area so its one commit
// action stays reachable, and the bottom fade appears only while more content
// remains below the fold.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "@/components/ui/Sheet";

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

describe("Sheet footer and scroll fade", () => {
  it("shows the fade on first open when the content already overflows", async () => {
    stubMatchMedia();
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get() {
        return this.hasAttribute("data-sheet-scroll") ? 1000 : 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get() {
        return this.hasAttribute("data-sheet-scroll") ? 300 : 0;
      },
    });
    try {
      render(
        <Sheet open onClose={() => {}} title="Tall sheet">
          <p>Sheet body</p>
        </Sheet>,
      );
      const fade = document.querySelector("[data-scroll-fade]") as HTMLElement;
      await waitFor(() => expect(fade.className).toContain("opacity-100"));
    } finally {
      delete (HTMLElement.prototype as { scrollHeight?: unknown }).scrollHeight;
      delete (HTMLElement.prototype as { clientHeight?: unknown }).clientHeight;
    }
  });

  it("keeps the footer outside the scroller and fades only when more remains", async () => {
    stubMatchMedia();
    render(
      <Sheet
        open
        onClose={() => {}}
        title="Test sheet"
        footer={<button type="button">Done</button>}
      >
        <p>Sheet body</p>
      </Sheet>,
    );

    const scroller = document.querySelector("[data-sheet-scroll]") as HTMLElement;
    const fade = document.querySelector("[data-scroll-fade]") as HTMLElement;
    const done = screen.getByRole("button", { name: "Done" });
    expect(scroller).toBeTruthy();
    expect(fade).toBeTruthy();
    expect(scroller.contains(done)).toBe(false);

    Object.defineProperty(scroller, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(scroller, "clientHeight", { configurable: true, value: 300 });
    scroller.scrollTop = 200;
    fireEvent.scroll(scroller);
    await waitFor(() => expect(fade.className).toContain("opacity-100"));

    scroller.scrollTop = 700;
    fireEvent.scroll(scroller);
    await waitFor(() => expect(fade.className).toContain("opacity-0"));
  });
});
