// @vitest-environment jsdom
// Composer slash and @ pickers: inline listbox semantics, token filtering,
// keyboard selection without sending, and draft preservation on escape.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntentBar } from "@/components/IntentBar";
import { buildComposerPicker } from "@/lib/composer-picker";
import { deskCopy } from "@/lib/desk-language";
import fixture from "../fixtures/medical-transcript.json";

const history = fixture.messages as unknown as UIMessage[];
const labels = deskCopy["en-ZA"].commands;

function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function renderComposer(onSubmit = vi.fn()) {
  render(
    <IntentBar
      busy={false}
      streaming={false}
      dock="docked"
      history={history}
      halted={new Set()}
      onSubmit={onSubmit}
      onStop={() => {}}
    />,
  );
  return { input: screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement, onSubmit };
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("composer picker building", () => {
  it("filters commands by tokens and leads with exact and prefix matches", () => {
    const picker = buildComposerPicker("/compare", history, labels);
    expect(picker?.kind).toBe("command");
    if (picker?.kind !== "command") return;
    expect(picker.options[0]).toMatchObject({ key: "compare", label: "Side by side" });
    expect(picker.options.map((option) => option.kind === "command" && option.key)).toEqual([
      "compare",
      "benefits",
    ]);

    const tokens = buildComposerPicker("/show cheapest", history, labels);
    expect(tokens?.options.map((option) => option.kind === "command" && option.key)).toEqual([
      "cheapest",
    ]);
  });

  it("lists matching offers and keeps the text before the @ token", () => {
    const picker = buildComposerPicker("Check this @bon", history, labels);
    expect(picker?.kind).toBe("offer");
    expect(picker?.offerPrefix).toBe("Check this");
    expect(picker?.dismissText).toBe("Check this ");
    expect(picker?.options.length).toBeGreaterThan(0);
    expect(
      picker?.options.every((option) => option.kind === "offer" && /bon/i.test(option.label)),
    ).toBe(true);
  });

  it("returns null for an ordinary draft", () => {
    expect(buildComposerPicker("Explain this.", history, labels)).toBeNull();
  });
});

describe("composer picker interaction", () => {
  it("moves the active option with arrow keys and selects with Enter without sending", async () => {
    const { input, onSubmit } = renderComposer();
    fireEvent.change(input, { target: { value: "/decide" } });
    const list = await screen.findByRole("listbox", { name: "Follow-up tools" });
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.getAttribute("aria-controls")).toBe(list.id);
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    const option = within(list).getByRole("option", { name: /Help me decide/ });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe(option.id);
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(within(list).getByRole("option", { name: /Help me decide/ })).toBe(option);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("Help me decide");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(input);
  });

  it("closes on Escape, preserves the prefix before @, and sends nothing", async () => {
    const { input, onSubmit } = renderComposer();
    fireEvent.change(input, { target: { value: "Check this @bon" } });
    const list = await screen.findByRole("listbox", { name: "Follow-up tools" });
    expect(within(list).getAllByRole("option").length).toBeGreaterThan(0);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("Check this ");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input.getAttribute("role")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("attaches a clicked offer reference and closes the picker", async () => {
    const { input } = renderComposer();
    fireEvent.change(input, { target: { value: "@bon" } });
    const list = await screen.findByRole("listbox", { name: "Follow-up tools" });
    fireEvent.click(within(list).getByRole("option", { name: /Bonitas · BonStart Plus/ }));
    expect(input.value).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.getAllByText(/Bonitas · BonStart Plus/).length).toBeGreaterThan(0);
  });

  it("shows the no-match state and clears the trigger with Dismiss", async () => {
    const { input } = renderComposer();
    fireEvent.change(input, { target: { value: "/zzzz" } });
    const list = await screen.findByRole("listbox", { name: "Follow-up tools" });
    expect(within(list).queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText(/No matches/)).toBeTruthy();
    expect(input.getAttribute("aria-activedescendant")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(input.value).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
