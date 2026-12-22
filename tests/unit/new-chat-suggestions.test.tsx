// @vitest-environment jsdom
import type { ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { EmptyState } from "@/components/EmptyState";
import { NewChatSuggestions, SUGGESTION_CYCLE_MS } from "@/components/NewChatSuggestions";
import { ENTRY_SAMPLE_NOTICE, ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { FILL_INTENT_EVENT, REFINE_QUERY_EVENT, type FillIntentDetail } from "@/lib/refine-event";

beforeAll(() => {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderSuggestions(props: ComponentProps<typeof NewChatSuggestions> = {}, reduced = false) {
  const tree = <NewChatSuggestions {...props} />;
  return reduced
    ? render(<MotionConfig reducedMotion="always">{tree}</MotionConfig>)
    : render(tree);
}

const group = () => screen.getByRole("group", { name: "Suggested prompts" });
const pillLabels = () =>
  within(group())
    .getAllByRole("button")
    .map((button) => button.textContent);
const root = () => document.querySelector<HTMLElement>("[data-new-chat-suggestions]");

function useFakeCycleTimers() {
  // Only the cycle timeout is faked: Motion's exit animation keeps using real
  // requestAnimationFrame so AnimatePresence can finish between assertions.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

function advanceCycle(ms = SUGGESTION_CYCLE_MS) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

async function finishCycle() {
  vi.useRealTimers();
  await waitFor(() => expect(pillLabels()).toEqual(["Personal loan", "Credit card"]));
}

describe("NewChatSuggestions", () => {
  it("opens on the first pair of worked prompt ideas with the sample notice", () => {
    renderSuggestions();

    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);
    for (const label of ["Medical aid", "Car cover", "Next", "Pause"]) {
      const button = screen.getByRole("button", {
        name:
          label === "Next" ? "Next suggestions" : label === "Pause" ? "Pause suggestions" : label,
      });
      expect(button.tagName).toBe("BUTTON");
      expect(button.getAttribute("type")).toBe("button");
      expect(button.hasAttribute("disabled")).toBe(false);
    }
    expect(screen.getByText(ENTRY_SAMPLE_NOTICE)).toBeTruthy();
    expect(group().getAttribute("aria-describedby")).toBe(screen.getByText(ENTRY_SAMPLE_NOTICE).id);
    expect(root()?.getAttribute("data-paused")).toBeNull();
  });

  it("auto-cycles to the next pair once the idle interval elapses", async () => {
    useFakeCycleTimers();
    renderSuggestions();

    advanceCycle(SUGGESTION_CYCLE_MS - 1);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    advanceCycle(1);
    await finishCycle();
    expect(screen.queryByRole("button", { name: "Medical aid" })).toBeNull();
    // Automatic changes stay silent for assistive technology.
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("wraps through every round with the Next control and announces manual changes", async () => {
    renderSuggestions();
    const next = () => screen.getByRole("button", { name: "Next suggestions" });

    fireEvent.click(next());
    await waitFor(() => expect(pillLabels()).toEqual(["Personal loan", "Credit card"]));
    expect(screen.getByRole("status").textContent).toBe(
      "Suggested prompts: Personal loan, Credit card",
    );

    fireEvent.click(next());
    await waitFor(() => expect(pillLabels()).toEqual(["Hospital plan", "Life cover"]));
    expect(screen.getByRole("status").textContent).toBe(
      "Suggested prompts: Hospital plan, Life cover",
    );

    fireEvent.click(next());
    await waitFor(() => expect(pillLabels()).toEqual(["Medical aid", "Car cover"]));
    expect(screen.getByRole("status").textContent).toBe(
      "Suggested prompts: Medical aid, Car cover",
    );
  });

  it("advances once per rapid Next press without dropping any press", async () => {
    renderSuggestions();
    const next = screen.getByRole("button", { name: "Next suggestions" });

    fireEvent.click(next);
    fireEvent.click(next);

    await waitFor(() => expect(pillLabels()).toEqual(["Hospital plan", "Life cover"]));
    expect(screen.getByRole("status").textContent).toBe(
      "Suggested prompts: Hospital plan, Life cover",
    );
  });

  it("fills the composer with the worked prompt without sending it", () => {
    const fill = vi.fn();
    const send = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    window.addEventListener(REFINE_QUERY_EVENT, send);
    try {
      renderSuggestions();
      fireEvent.click(screen.getByRole("button", { name: "Medical aid" }));

      expect(fill).toHaveBeenCalledTimes(1);
      const detail = (fill.mock.calls[0][0] as CustomEvent<FillIntentDetail>).detail;
      expect(detail).toEqual({ promptText: ENTRY_SUGGESTIONS[0].prompt, append: false });
      expect(send).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill);
      window.removeEventListener(REFINE_QUERY_EVENT, send);
    }
  });

  it("fills a freshly cycled suggestion's prompt too", async () => {
    const fill = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    try {
      renderSuggestions();
      fireEvent.click(screen.getByRole("button", { name: "Next suggestions" }));
      await waitFor(() => expect(pillLabels()).toEqual(["Personal loan", "Credit card"]));

      fireEvent.click(screen.getByRole("button", { name: "Credit card" }));
      expect((fill.mock.calls[0][0] as CustomEvent<FillIntentDetail>).detail.promptText).toBe(
        ENTRY_SUGGESTIONS[3].prompt,
      );
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill);
    }
  });

  it("pauses auto-cycling and resumes with a fresh full interval", async () => {
    useFakeCycleTimers();
    renderSuggestions();

    fireEvent.click(screen.getByRole("button", { name: "Pause suggestions" }));
    expect(screen.getByRole("button", { name: "Resume suggestions" })).toBeTruthy();
    expect(root()?.getAttribute("data-paused")).toBe("true");
    advanceCycle(SUGGESTION_CYCLE_MS * 3);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    fireEvent.click(screen.getByRole("button", { name: "Resume suggestions" }));
    expect(root()?.getAttribute("data-paused")).toBeNull();
    advanceCycle(SUGGESTION_CYCLE_MS - 1);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);
    advanceCycle(1);
    await finishCycle();
  });

  it("pauses while a mouse hovers the strip and restarts when it leaves", async () => {
    useFakeCycleTimers();
    renderSuggestions();

    fireEvent.pointerEnter(root()!, { pointerType: "mouse" });
    advanceCycle(SUGGESTION_CYCLE_MS * 2);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    fireEvent.pointerLeave(root()!, { pointerType: "mouse" });
    advanceCycle(SUGGESTION_CYCLE_MS);
    await finishCycle();
  });

  it("pauses while a pill has keyboard focus and resumes once focus exits the pills", async () => {
    useFakeCycleTimers();
    renderSuggestions();

    const pill = screen.getByRole("button", { name: "Medical aid" });
    fireEvent.focus(pill);
    advanceCycle(SUGGESTION_CYCLE_MS * 2);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    // Moving focus to the Next control leaves the pill set, so the timer
    // restarts even though focus is still inside the strip.
    fireEvent.blur(pill, {
      relatedTarget: screen.getByRole("button", { name: "Next suggestions" }),
    });
    advanceCycle(SUGGESTION_CYCLE_MS);
    await finishCycle();
  });

  it("keeps cycling after Resume even while the Resume button keeps focus", async () => {
    useFakeCycleTimers();
    renderSuggestions();
    const pause = screen.getByRole("button", { name: "Pause suggestions" });
    fireEvent.focus(pause);
    fireEvent.click(pause);

    const resume = screen.getByRole("button", { name: "Resume suggestions" });
    fireEvent.focus(resume);
    fireEvent.click(resume);
    advanceCycle(SUGGESTION_CYCLE_MS);
    await finishCycle();
  });

  it("pauses on a touch press, clears on pointercancel without choosing, then resumes", async () => {
    useFakeCycleTimers();
    const fill = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    try {
      renderSuggestions();
      const pill = screen.getByRole("button", { name: "Medical aid" });

      fireEvent.pointerDown(pill, { pointerType: "touch", pointerId: 7 });
      expect(root()?.getAttribute("data-paused")).toBe("true");
      advanceCycle(SUGGESTION_CYCLE_MS * 2);
      expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

      // The browser cancelled the touch: no click follows, nothing is chosen.
      fireEvent.pointerCancel(window, { pointerType: "touch", pointerId: 7 });
      expect(fill).not.toHaveBeenCalled();
      expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

      advanceCycle(SUGGESTION_CYCLE_MS);
      await finishCycle();
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill);
    }
  });

  it("chooses a pill on the completed touch tap, not on press alone", () => {
    const fill = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill);
    try {
      renderSuggestions();
      const pill = screen.getByRole("button", { name: "Car cover" });

      fireEvent.pointerDown(pill, { pointerType: "touch", pointerId: 9 });
      expect(fill).not.toHaveBeenCalled();
      fireEvent.pointerUp(window, { pointerType: "touch", pointerId: 9 });
      expect(fill).not.toHaveBeenCalled();
      fireEvent.click(pill);

      expect(fill).toHaveBeenCalledTimes(1);
      expect((fill.mock.calls[0][0] as CustomEvent<FillIntentDetail>).detail.promptText).toBe(
        ENTRY_SUGGESTIONS[1].prompt,
      );
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill);
    }
  });

  it("pauses while the document is hidden and resumes when it is visible again", async () => {
    useFakeCycleTimers();
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    try {
      renderSuggestions();
      expect(root()?.getAttribute("data-paused")).toBe("true");
      advanceCycle(SUGGESTION_CYCLE_MS * 2);
      expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

      visibility.mockReturnValue("visible");
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      advanceCycle(SUGGESTION_CYCLE_MS);
      await finishCycle();
    } finally {
      visibility.mockRestore();
    }
  });

  it("does not cycle or accept picks until the desk is ready", async () => {
    useFakeCycleTimers();
    const { rerender } = renderSuggestions({ ready: false });

    for (const button of within(group()).getAllByRole("button")) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
    advanceCycle(SUGGESTION_CYCLE_MS * 2);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    rerender(<NewChatSuggestions ready />);
    advanceCycle(SUGGESTION_CYCLE_MS);
    await finishCycle();
  });

  it("clears its pending timer and listeners on unmount", () => {
    useFakeCycleTimers();
    const removeListener = vi.spyOn(document, "removeEventListener");
    const { unmount } = renderSuggestions();
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });

  it("suspends cycling while focus sits in the composer and resumes on blur", async () => {
    useFakeCycleTimers();
    render(<EmptyState composer={<textarea aria-label="What are you comparing?" />} />);
    const field = screen.getByRole("textbox", { name: "What are you comparing?" });

    fireEvent.focus(field);
    expect(root()?.getAttribute("data-paused")).toBe("true");
    advanceCycle(SUGGESTION_CYCLE_MS * 2);
    expect(pillLabels()).toEqual(["Medical aid", "Car cover"]);

    fireEvent.blur(field, { relatedTarget: null });
    advanceCycle(SUGGESTION_CYCLE_MS);
    await finishCycle();
  });

  it("swaps rounds under reduced motion with opacity only and no vertical travel", async () => {
    renderSuggestions({}, true);
    fireEvent.click(screen.getByRole("button", { name: "Next suggestions" }));

    const leaving = document.querySelector<HTMLElement>('[data-suggestion-set="cover-and-car"]');
    expect(leaving).not.toBeNull();
    await waitFor(() => {
      expect((leaving?.getAttribute("style") ?? "").toLowerCase()).toContain(
        "pointer-events: none",
      );
      expect(leaving?.getAttribute("style") ?? "").not.toMatch(/translate|transform/);
    });

    await waitFor(() => expect(pillLabels()).toEqual(["Personal loan", "Credit card"]));
    const entering = document.querySelector<HTMLElement>('[data-suggestion-set="borrowing"]');
    expect(entering?.getAttribute("style") ?? "").not.toMatch(/translate|transform/);
    expect(screen.getByRole("status").textContent).toBe(
      "Suggested prompts: Personal loan, Credit card",
    );
  });

  it("moves the leaving set down and brings the next set down into place with motion allowed", async () => {
    renderSuggestions();
    fireEvent.click(screen.getByRole("button", { name: "Next suggestions" }));

    // The leaving set is still mounted briefly while it fades and drifts
    // down; it must not accept pointer input while doing so.
    const leaving = document.querySelector<HTMLElement>('[data-suggestion-set="cover-and-car"]');
    expect(leaving).not.toBeNull();
    await waitFor(() => {
      expect(leaving?.style.transform).toMatch(/translateY\((?:\d|\.)/);
      expect(leaving?.style.pointerEvents).toBe("none");
    });
    await waitFor(() => expect(pillLabels()).toEqual(["Personal loan", "Credit card"]));
    const entering = document.querySelector<HTMLElement>('[data-suggestion-set="borrowing"]');
    expect(entering).not.toBeNull();
    expect(entering?.style.transform).not.toBe("none");
  });
});
