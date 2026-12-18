// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UIMessage } from "ai";
import { AssistantReply } from "@/components/AssistantReply";
import { DEFAULT_PROFILE } from "@/lib/profile";
import fixture from "../fixtures/medical-transcript.json";

const message = fixture.messages[1] as unknown as UIMessage;
beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("short answer", () => {
  it("leads with a single catch and keeps supporting controls below the action", () => {
    const { container } = render(
      <AssistantReply isLatest message={message} streaming={false} profile={DEFAULT_PROFILE} />,
    );
    const card = container.querySelector('[data-inline-result][data-surface="reply"]')!;
    const primary = card.querySelector("[data-primary-action]")!;
    expect(primary.classList.contains("w-full")).toBe(true);
    expect(card.querySelector("[data-secondary-action]")?.className).not.toContain(
      "bg-accent-soft",
    );
    expect(card.querySelector("[data-inline-figure]")?.classList.contains("flex-wrap")).toBe(true);
    expect(
      card
        .querySelector("[data-catch-block]")!
        .compareDocumentPosition(card.querySelector("[data-inline-figure]")!),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      primary.compareDocumentPosition(screen.getByRole("radiogroup", { name: "Price period" })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(card.querySelectorAll("[data-inline-adjustment] dt.truncate")).toHaveLength(0);
    expect(card.querySelector("[data-rank-caption] .text-verify")).toBeNull();
    expect((screen.getByLabelText("GP visits a year") as HTMLInputElement).value).toBe("4");
    const before = card.querySelector("[data-inline-adjustment] dl")!.textContent;
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    expect(card.querySelector("[data-inline-adjustment] dl")!.textContent).not.toBe(before);
  });
  it("mounts the full deck on request and returns to the short answer", () => {
    const scroll = vi.fn();
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scroll;
    try {
      const { container } = render(
        <AssistantReply isLatest message={message} streaming={false} profile={DEFAULT_PROFILE} />,
      );
      const toggle = screen.getByRole("button", { name: "Compare all 5 options" });
      expect(toggle.hasAttribute("aria-controls")).toBe(false);
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(container.querySelector("[data-answer-comparison]")).toBeNull();
      fireEvent.click(toggle);
      const deck = container.querySelector("[data-answer-comparison]")!;
      expect(toggle.getAttribute("aria-controls")).toBe(deck.id);
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(deck.querySelectorAll("[data-deck-card]")).toHaveLength(5);
      expect(document.activeElement).toBe(deck);
      expect(scroll).toHaveBeenCalledWith({ behavior: "instant", block: "start" });
      fireEvent.click(toggle);
      expect(container.querySelector("[data-answer-comparison]")).toBeNull();
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });
});
