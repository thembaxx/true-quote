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
    expect(card.querySelector("[data-secondary-action]")).toBeNull();
    expect(card.querySelector("[data-inline-figure]")?.classList.contains("flex-wrap")).toBe(true);
    expect(
      card
        .querySelector("[data-catch-block]")!
        .compareDocumentPosition(card.querySelector("[data-inline-figure]")!),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      primary.compareDocumentPosition(screen.getByRole("radiogroup", { name: "Price period" })),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(card.querySelector("[data-rank-caption] .text-verify")).toBeNull();
    // The yearly estimate is a closed disclosure on the compact medical answer.
    expect(card.querySelector("[data-inline-adjustment]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Estimate a year of costs$/ }));
    expect(card.querySelectorAll("[data-inline-adjustment] dt.truncate")).toHaveLength(0);
    expect((screen.getByLabelText("GP visits per year") as HTMLInputElement).value).toBe("4");
    const before = card.querySelector("[data-inline-adjustment] [data-gp-breakdown]")!.textContent;
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    expect(
      card.querySelector("[data-inline-adjustment] [data-gp-breakdown]")!.textContent,
    ).not.toBe(before);
  });
  it("keeps a standard comparison's full-care submission on its typed request", () => {
    const standard = structuredClone(message) as UIMessage;
    standard.parts.unshift({
      type: "data-view-policy",
      data: { adaptiveGp: true, builderOnly: false },
    } as never);
    const onAnnualRequest = vi.fn().mockReturnValue(true);
    const { container } = render(
      <AssistantReply
        isLatest
        message={standard}
        streaming={false}
        profile={DEFAULT_PROFILE}
        onAnnualRequest={onAnnualRequest}
      />,
    );
    const original = container.querySelector("[data-inline-figure]")!.textContent;
    fireEvent.click(screen.getByRole("button", { name: /^Estimate a year of costs$/ }));
    const second = screen.getByLabelText("GP plan 2", { exact: true }) as HTMLSelectElement;
    const first = (screen.getByLabelText("GP plan 1", { exact: true }) as HTMLSelectElement).value;
    fireEvent.change(second, { target: { value: second.options[2].value } });
    fireEvent.click(screen.getByRole("button", { name: "Increase gp visits a year" }));
    fireEvent.click(screen.getByText("Review full-year inputs"));
    fireEvent.click(screen.getByRole("button", { name: "Recalculate the full year" }));

    const request = onAnnualRequest.mock.calls[0][0];
    expect(container.querySelector("[data-inline-figure]")!.textContent).toBe(original);
    expect(request.source).toBe(standard.id);
    expect(request.ids).toEqual([first, second.options[2].value]);
    expect(request.visits).toBe(5);
    expect(request.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(request.care).toEqual({
      gpVisitsPerYear: 5,
      specialistVisitsPerYear: 2,
      admissionsPerYear: 0,
    });
    expect(request.care).not.toHaveProperty("childAges");
  });
  it("measures the short answer against a stated budget and stays silent without one", () => {
    const withBudget = structuredClone(message) as unknown as {
      parts: Record<string, unknown>[];
    };
    for (const part of withBudget.parts) {
      if (typeof part.type === "string" && part.type.startsWith("tool-")) {
        part.input = { ...(part.input as object), maxMonthlyBudgetZar: 3000 };
        part.output = {
          ...(part.output as object),
          inputs: { ...(part.input as object) },
        };
      }
    }
    const { container, unmount } = render(
      <AssistantReply
        isLatest
        message={withBudget as unknown as UIMessage}
        streaming={false}
        profile={DEFAULT_PROFILE}
        refillText="Can I afford this?"
      />,
    );
    const card = container.querySelector('[data-inline-result][data-surface="reply"]')!;
    const marker = card.querySelector("[data-budget-marker]")!;
    expect(marker).toBeTruthy();
    expect(marker.textContent?.replace(/\s+/g, " ")).toContain("over your R3 000 monthly budget");
    unmount();
    const plain = render(
      <AssistantReply isLatest message={message} streaming={false} profile={DEFAULT_PROFILE} />,
    );
    expect(
      plain.container.querySelector(
        '[data-inline-result][data-surface="reply"] [data-budget-marker]',
      ),
    ).toBeNull();
  });
  it("mounts the full deck on request and returns to the short answer", () => {
    const scroll = vi.fn();
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scroll;
    try {
      const { container } = render(
        <AssistantReply isLatest message={message} streaming={false} profile={DEFAULT_PROFILE} />,
      );
      const toggle = screen.getByRole("button", { name: "Compare 5 plans" });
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
