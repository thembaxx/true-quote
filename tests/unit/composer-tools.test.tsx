// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntentBar } from "@/components/IntentBar";
import { rememberPrompt } from "@/lib/prompt-history";
import { FILL_INTENT_EVENT } from "@/lib/refine-event";

function stubMatchMedia() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

function userMessage(id: string, text: string): UIMessage {
  return { id, role: "user", parts: [{ type: "text", text }] } as UIMessage;
}

function assistantMessage(id: string, text: string): UIMessage {
  return { id, role: "assistant", parts: [{ type: "text", text }] } as UIMessage;
}

function intakeAssistantMessage(id: string): UIMessage {
  return {
    id,
    role: "assistant",
    parts: [
      { type: "step-start" },
      {
        type: "data-spec",
        data: {
          type: "patch",
          patch: {
            op: "add",
            path: "/elements/main",
            value: { type: "IntakeCard", props: { title: "Car cover", fields: ["sumInsured"] } },
          },
        },
      },
    ],
  } as UIMessage;
}

const COVER_HISTORY = [
  userMessage("u1", "Compare car cover for my hatchback"),
  assistantMessage("a1", "Here are car cover options."),
];

function renderBar(history?: UIMessage[], online = true) {
  const onSubmit = vi.fn();
  render(
    <IntentBar
      busy={false}
      streaming={false}
      dock="docked"
      history={history}
      halted={new Set()}
      online={online}
      onSubmit={onSubmit}
      onStop={() => {}}
    />,
  );
  return {
    input: screen.getByLabelText("Ask a follow-up") as HTMLTextAreaElement,
    onSubmit,
  };
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe("composer paste offer", () => {
  const quote =
    "Monthly premium R1 250 and excess R2 500. Policy starts in March 2027 and covers accident damage.";

  it("offers a non-destructive import for pasted quote text and lets the person keep it as a question", () => {
    const { input, onSubmit } = renderBar();
    fireEvent.change(input, { target: { value: quote } });
    fireEvent.paste(input, {
      clipboardData: { files: [], getData: () => quote },
    });
    expect(screen.getByText(/This looks like a quote/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep as a question" }));
    expect(screen.queryByText(/This looks like a quote/)).toBeNull();
    expect(input.value).toBe(quote);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("dismisses the import offer on a normal question and imports on confirmation", () => {
    const { input, onSubmit } = renderBar();
    fireEvent.change(input, { target: { value: "Compare medical aid under R5 000" } });
    fireEvent.paste(input, {
      clipboardData: {
        files: [],
        getData: () => "Compare medical aid under R5 000 a month for two adults",
      },
    });
    expect(screen.queryByText(/This looks like a quote/)).toBeNull();

    fireEvent.change(input, { target: { value: quote } });
    fireEvent.paste(input, {
      clipboardData: { files: [], getData: () => quote },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import these details" }));
    expect(screen.queryByText(/This looks like a quote/)).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("composer prompt history", () => {
  it("recalls the latest ask with ArrowUp when empty, remembers a submitted ask and clears history", async () => {
    rememberPrompt("Compare car cover");
    const { input, onSubmit } = renderBar(COVER_HISTORY);
    expect(input.value).toBe("");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("Compare car cover");

    fireEvent.change(input, { target: { value: "Compare medical aid for my family" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledWith("Compare medical aid for my family");
    expect(JSON.parse(window.localStorage.getItem("truequote.composer.history") ?? "[]")[0]).toBe(
      "Compare medical aid for my family",
    );

    const options = screen.getByRole("button", { name: "Composer options" });
    fireEvent.click(options);
    fireEvent.click(await screen.findByRole("button", { name: /Recent asks/ }));
    expect(screen.getByText("Recent asks", { selector: "p" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear history" }));
    expect(window.localStorage.getItem("truequote.composer.history")).toBeNull();
    expect(screen.queryByText("Recent asks", { selector: "p" })).toBeNull();
  });
});

describe("composer scope chip and follow-ups", () => {
  it("names the current product, allows switching scope, and shows matching follow-up chips", () => {
    const { input, onSubmit } = renderBar(COVER_HISTORY);
    const scopeButton = screen.getByRole("button", { name: "Comparing: Car insurance" });
    expect(screen.getByRole("group", { name: "Suggested follow-ups" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "What if I raise my cover?" })).toBeTruthy();

    fireEvent.click(scopeButton);
    const search = screen.getByLabelText("Search products to compare");
    fireEvent.change(search, { target: { value: "loan" } });
    fireEvent.click(screen.getByRole("option", { name: "Personal loan" }));
    expect(screen.getByRole("button", { name: "Comparing: Personal loan" })).toBeTruthy();
    expect(input.value).toBe("Compare a personal loan");
    expect(screen.queryByRole("group", { name: "Suggested follow-ups" })).toBeNull();
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByRole("button", { name: "What if I pay R500 more a month?" })).toBeTruthy();

    fireEvent.change(input, { target: { value: "Compare a personal loan" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear comparison scope" }));
    expect(screen.queryByRole("button", { name: /Comparing:/ })).toBeNull();
    expect(input.value).toBe("Compare a personal loan");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("hides follow-up chips while the latest reply is an intake card", () => {
    renderBar([
      userMessage("u1", "Compare car cover for my hatchback"),
      intakeAssistantMessage("a1"),
    ]);
    expect(screen.getByRole("button", { name: "Comparing: Car insurance" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Suggested follow-ups" })).toBeNull();
  });
});

describe("composer offline", () => {
  it("drafts Help me decide into the composer without sending", () => {
    const { input, onSubmit } = renderBar(COVER_HISTORY, false);
    expect(screen.getByText(/You’re offline/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Explore the latest answer/ })).toBeNull();
    const button = screen.getByRole("button", {
      name: "Draft “Help me decide” in the composer",
    });
    fireEvent.click(button);
    expect(input.value).toBe("Help me decide");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("composer command palette", () => {
  it("opens with Ctrl+K, filters, runs an ask without sending, and closes on Escape", () => {
    const fill = vi.fn();
    window.addEventListener(FILL_INTENT_EVENT, fill as EventListener);
    try {
      const { onSubmit } = renderBar();
      fireEvent.keyDown(window, { key: "k", ctrlKey: true });
      const dialog = screen.getByRole("dialog", { name: "Command palette" });
      const search = within(dialog).getByLabelText("Search commands");
      fireEvent.change(search, { target: { value: "loan" } });
      expect(within(dialog).queryByRole("option", { name: /Import a quote/ })).toBeNull();
      fireEvent.keyDown(search, { key: "Enter" });
      expect(fill).toHaveBeenCalledTimes(1);
      expect((fill.mock.calls[0][0] as CustomEvent).detail.promptText).toBe(
        "Compare a personal loan",
      );
      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.queryByRole("dialog", { name: "Command palette" })).toBeNull();

      fireEvent.keyDown(window, { key: "k", metaKey: true });
      const second = screen.getByRole("dialog", { name: "Command palette" });
      fireEvent.keyDown(within(second).getByLabelText("Search commands"), { key: "Escape" });
      expect(screen.queryByRole("dialog", { name: "Command palette" })).toBeNull();
    } finally {
      window.removeEventListener(FILL_INTENT_EVENT, fill as EventListener);
    }
  });

  it("lists import and renewal tools plus keyboard hints", () => {
    renderBar();
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = screen.getByRole("dialog", { name: "Command palette" });
    expect(within(dialog).getByRole("option", { name: /Import a quote/ })).toBeTruthy();
    expect(within(dialog).getByRole("option", { name: /Check medical aid renewal/ })).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText("Search commands"), {
      target: { value: "import" },
    });
    expect(
      within(dialog)
        .getByRole("option", { name: /Import a quote/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });
});
