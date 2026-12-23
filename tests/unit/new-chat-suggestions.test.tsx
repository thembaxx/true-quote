// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NewChatSuggestions } from "@/components/NewChatSuggestions";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { FILL_INTENT_EVENT, REFINE_QUERY_EVENT, type FillIntentDetail } from "@/lib/refine-event";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderSuggestions(props: ComponentProps<typeof NewChatSuggestions> = {}) {
  return render(<NewChatSuggestions {...props} />);
}

describe("NewChatSuggestions", () => {
  it("shows all examples without timers, next controls or pause controls", () => {
    const { container } = renderSuggestions();
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(
      ENTRY_SUGGESTIONS.map((entry) => entry.label),
    );
    expect(screen.queryByRole("button", { name: /next|pause|resume/i })).toBeNull();
    expect(container.querySelector("[data-suggestion-set]")).toBeNull();
  });

  it("fills the composer with the chosen prompt without sending it", () => {
    const fill = vi.fn();
    const send = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    window.addEventListener(REFINE_QUERY_EVENT, send);
    renderSuggestions();
    fireEvent.click(screen.getByRole("button", { name: "Credit card" }));
    const detail = (fill.mock.calls[0][0] as CustomEvent<FillIntentDetail>).detail;
    expect(detail).toEqual({ promptText: ENTRY_SUGGESTIONS[3].prompt, append: false });
    expect(send).not.toHaveBeenCalled();
    window.removeEventListener(FILL_INTENT_EVENT, fill);
    window.removeEventListener(REFINE_QUERY_EVENT, send);
  });

  it("prevents selection until the composer is ready", () => {
    renderSuggestions({ ready: false });
    for (const button of screen.getAllByRole("button")) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
