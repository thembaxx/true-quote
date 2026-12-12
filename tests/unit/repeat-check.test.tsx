// @vitest-environment jsdom
// The saved-check offer card and the composer menu above the dock: the offer
// morphs in place, and a kept check fills the box for editing instead of sending.
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IntentBar } from "@/components/IntentBar";
import { RepeatCheckOffer } from "@/components/RepeatCheckOffer";
import type { SavedCheck } from "@/lib/saved-checks";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
});

/** jsdom has no matchMedia; the composer compact query needs one to render. */
function stubMatchMedia(matches = false) {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn(() => ({
    matches,
    media: "",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

const CHECK: SavedCheck = {
  key: "medical:2:2",
  category: "medical",
  label: "Medical aid",
  detail: "2 adults · 2 children",
  fillText: "Compare medical aid for 2 adults and 2 children.",
  savedAt: 1_700_000_000_000,
};

/** Emulates the desk page: saving flips the kept flag the card then settles on. */
function OfferHarness({ onSave }: { onSave: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <RepeatCheckOffer
      label="Medical aid"
      detail="2 adults · 2 children"
      count={3}
      saved={saved}
      onSave={() => {
        setSaved(true);
        onSave();
      }}
      onDismiss={vi.fn()}
      onUndo={vi.fn()}
    />
  );
}

describe("RepeatCheckOffer", () => {
  it("offers with the evidence, then morphs through saving to saved", async () => {
    const onSave = vi.fn();
    render(<OfferHarness onSave={onSave} />);

    expect(screen.getByText("Save this as a check?")).toBeTruthy();
    expect(screen.getByText(/compared medical aid/)).toBeTruthy();
    expect(screen.getByText(/3 times/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save check" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Saving check")).toBeTruthy();

    expect(await screen.findByText("Saved", {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save check" })).toBeNull();
  });

  it("undoes a kept check from the saved line", () => {
    const onUndo = vi.fn();
    render(
      <RepeatCheckOffer
        label="Medical aid"
        detail="2 adults · 2 children"
        count={3}
        saved
        onSave={vi.fn()}
        onDismiss={vi.fn()}
        onUndo={onUndo}
      />,
    );

    expect(screen.getByText("Saved")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("waves the offer away with Not now", () => {
    const onDismiss = vi.fn();
    render(
      <RepeatCheckOffer
        label="Personal loan"
        detail="R50 000 · 36 months"
        count={4}
        saved={false}
        onSave={vi.fn()}
        onDismiss={onDismiss}
        onUndo={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("IntentBar saved checks", () => {
  it("fills the composer from the menu without sending", async () => {
    stubMatchMedia();
    const onSubmit = vi.fn();
    const onInvoke = vi.fn();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={onSubmit}
        onStop={() => {}}
        dock="docked"
        savedChecks={[CHECK]}
        onInvokeSavedCheck={onInvoke}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Saved checks" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Medical aid/ }));

    const field = screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement;
    expect(field.value).toBe(CHECK.fillText);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onInvoke).toHaveBeenCalledWith(CHECK.key);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull(), { timeout: 3000 });
  });

  it("teaches the empty menu when nothing is kept yet", () => {
    stubMatchMedia();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
        savedChecks={[]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Saved checks" }));
    expect(screen.getByText(/No saved checks yet/)).toBeTruthy();
  });

  it("points the placeholder at saved checks until first reopened", () => {
    stubMatchMedia();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
        savedChecks={[CHECK]}
        savedChecksHint
      />,
    );

    const field = screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement;
    expect(field.placeholder).toContain("open a check");
  });

  it("removes one check and clears all from the menu", () => {
    stubMatchMedia();
    const onRemove = vi.fn();
    const onClear = vi.fn();
    const second: SavedCheck = {
      ...CHECK,
      key: "credit:personal-loan:50000:36",
      category: "credit",
      label: "Personal loan",
      detail: "R50 000 · 36 months",
      fillText: "Compare a personal loan of R50 000 over 36 months.",
    };
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
        savedChecks={[CHECK, second]}
        onRemoveSavedCheck={onRemove}
        onClearSavedChecks={onClear}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Saved checks" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Medical aid" }));
    expect(onRemove).toHaveBeenCalledWith(CHECK.key);

    fireEvent.click(screen.getByRole("button", { name: "Clear all checks" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("walks the menu with arrows and returns focus on Escape", async () => {
    stubMatchMedia();
    const second: SavedCheck = {
      ...CHECK,
      key: "credit:personal-loan:50000:36",
      category: "credit",
      label: "Personal loan",
      detail: "R50 000 · 36 months",
      fillText: "Compare a personal loan of R50 000 over 36 months.",
    };
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
        savedChecks={[CHECK, second]}
      />,
    );

    const toggle = screen.getByRole("button", { name: "Saved checks" });
    fireEvent.click(toggle);
    const rows = screen.getAllByRole("menuitem");
    expect(document.activeElement).toBe(rows[0]);

    fireEvent.keyDown(rows[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(rows[1], { key: "ArrowDown" });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(rows[0], { key: "End" });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(rows[1], { key: "Home" });
    expect(document.activeElement).toBe(rows[0]);

    fireEvent.keyDown(rows[0], { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull(), { timeout: 3000 });
    expect(document.activeElement).toBe(toggle);
  });

  it("shows kept age and a due note when rates moved since", () => {
    stubMatchMedia();
    const recent: SavedCheck = { ...CHECK, savedAt: Date.now() - 3 * 24 * 60 * 60 * 1000 };
    const due: SavedCheck = {
      key: "insurance:car:250000",
      category: "insurance",
      label: "Car cover",
      detail: "R250 000 cover",
      fillText: "Compare car cover for R250 000 of cover.",
      // Before the indicative dataset's Dec 2026 revalidation took effect.
      savedAt: Date.UTC(2026, 10, 1),
    };
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
        savedChecks={[recent, due]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Saved checks" }));
    expect(screen.getByText(/saved 3 days ago/)).toBeTruthy();
    expect(screen.getByText(/saved 1 Nov 2026/)).toBeTruthy();
    expect(screen.getByText("Rates were revalidated since you saved this")).toBeTruthy();
  });

  it("fills the inline composer from the menu on the entry screen", () => {
    stubMatchMedia();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        savedChecks={[CHECK]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Saved checks" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Medical aid/ }));

    const field = screen.getByLabelText("Describe what you need to compare") as HTMLTextAreaElement;
    expect(field.value).toBe(CHECK.fillText);
  });

  it("hides the button entirely when saved checks are not wired in", () => {
    stubMatchMedia();
    render(
      <IntentBar
        busy={false}
        streaming={false}
        onSubmit={vi.fn()}
        onStop={() => {}}
        dock="docked"
      />,
    );

    expect(screen.queryByRole("button", { name: "Saved checks" })).toBeNull();
    const field = screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement;
    expect(field.placeholder).toBe("Ask a follow-up…");
  });
});
