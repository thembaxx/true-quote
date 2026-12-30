// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntakeMic } from "@/components/intake/IntakeMic";
import { IntakeCard } from "@/components/intake/IntakeCard";
import { QuoteDrop, useQuoteDrop } from "@/components/QuoteDrop";
import { IntakeProvider, QuoteProvider } from "@/components/quote-context";
import { Select } from "@/components/ui/Select";
import { DEFAULT_PROFILE } from "@/lib/profile";

function stubMatchMedia() {
  (window as unknown as { matchMedia: unknown }).matchMedia = vi.fn((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
}

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  onaudiostart: (() => void) | null = null;
  onaudioend: (() => void) | null = null;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  stopped = false;
  aborted = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
  abort() {
    this.aborted = true;
  }
  hear(transcript: string) {
    this.onresult?.({ results: [[{ transcript }]] });
  }
  fail(error: string) {
    this.onerror?.({ error });
  }
}

beforeEach(() => {
  stubMatchMedia();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  vi.restoreAllMocks();
});

describe("IntakeMic", () => {
  it("stays hidden when the browser has no speech recognition", () => {
    render(<IntakeMic label="Speak amount" onHeard={() => {}} />);
    expect(screen.queryByRole("button", { name: "Speak amount" })).toBeNull();
  });

  it("starts only on tap, returns the final transcript and stops cleanly", () => {
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRecognition;
    FakeRecognition.instances = [];
    const onHeard = vi.fn();
    render(<IntakeMic label="Speak amount" onHeard={onHeard} />);
    const button = screen.getByRole("button", { name: "Speak amount" });
    expect(FakeRecognition.instances).toHaveLength(0);
    fireEvent.click(button);
    const recognition = FakeRecognition.instances[0];
    expect(recognition.started).toBe(true);
    expect(recognition.lang).toBe("en-ZA");
    expect(screen.getByRole("button", { name: "Stop voice input" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    recognition.hear("four thousand five hundred");
    expect(onHeard).toHaveBeenCalledWith("four thousand five hundred");
    fireEvent.click(screen.getByRole("button", { name: "Stop voice input" }));
    expect(recognition.stopped).toBe(true);
    expect(screen.getByRole("button", { name: "Speak amount" })).toBeTruthy();
  });

  it("explains permission, silence, capture and network errors", () => {
    (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = FakeRecognition;
    FakeRecognition.instances = [];
    render(<IntakeMic label="Speak amount" onHeard={() => {}} />);
    const cases: Array<[string, RegExp]> = [
      ["not-allowed", /Microphone access was denied/],
      ["no-speech", /No speech was heard/],
      ["audio-capture", /No microphone was found/],
      ["network", /needs a network connection/],
      ["unknown", /did not work on this device/],
    ];
    for (const [error, expected] of cases) {
      fireEvent.click(screen.getByRole("button", { name: /Speak amount|Stop voice input/ }));
      const recognition = FakeRecognition.instances.at(-1)!;
      act(() => recognition.fail(error));
      expect(
        screen.getAllByRole("status").some((node) => expected.test(node.textContent ?? "")),
      ).toBe(true);
    }
  });
});

describe("IntakeCard quote import", () => {
  it("offers paste import on a money step, confirms a row and records provenance", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <IntakeProvider
        chatId={null}
        onSubmit={() => {}}
        profile={DEFAULT_PROFILE}
        stated={{ insuranceProduct: "car" }}
      >
        <IntakeCard
          title="Car cover"
          fields={["sumInsured", "insuranceProduct"]}
          submitLabel="Compare cover"
        />
      </IntakeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Use a quote, letter or policy" }));
    const textarea = screen.getByLabelText("Paste a quote, letter or policy");
    fireEvent.change(textarea, {
      target: { value: "Your schedule. Sum insured R350 000. Monthly income R45 000." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check these details" }));

    expect(screen.getByText("Check these details against your quote")).toBeTruthy();
    const confirm = screen.getByLabelText("Confirm Sum insured from quote") as HTMLInputElement;
    expect(confirm.value).toBe("350000");
    expect(screen.queryByLabelText("Confirm Monthly income from quote")).toBeNull();

    fireEvent.change(confirm, { target: { value: "R375 000" } });
    fireEvent.click(screen.getByRole("button", { name: "Use Sum insured" }));

    expect(
      screen.getByText("We read these from your quote or letter. Nothing is priced until you continue."),
    ).toBeTruthy();
    expect(screen.getByText(/Sum insured: R375\s000/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Use Sum insured" })).toBeNull();
    expect(screen.queryByLabelText("Paste a quote, letter or policy")).toBeNull();
    expect(screen.getByRole("button", { name: "Use a quote, letter or policy" })).toBeTruthy();
  });

  it("explains an empty paste and can dismiss a parsed row without applying it", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <IntakeProvider
        chatId={null}
        onSubmit={() => {}}
        profile={DEFAULT_PROFILE}
      >
        <IntakeCard title="Cover" fields={["sumInsured"]} submitLabel="Compare cover" />
      </IntakeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Use a quote, letter or policy" }));
    fireEvent.click(screen.getByRole("button", { name: "Check these details" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Paste the text or choose a document first.",
    );
    fireEvent.change(screen.getByLabelText("Paste a quote, letter or policy"), {
      target: { value: "Sum insured R350 000." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check these details" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Sum insured from quote" }));
    expect(screen.queryByRole("button", { name: "Use Sum insured" })).toBeNull();
    expect(screen.queryByText(/We read these from your quote or letter/)).toBeNull();
  });
});

describe("IntakeCard age mode and one-line fill", () => {
  it("explains pricing before an age is entered and prices once typed", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <IntakeProvider chatId={null} onSubmit={() => {}} profile={DEFAULT_PROFILE}>
        <IntakeCard title="Medical aid" fields={["dateOfBirth"]} submitLabel="Compare plans" />
      </IntakeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "I'd rather enter my age" }));
    expect(
      screen.getByText(
        "Age is priced on your next birthday. A birthday this year can change the premium.",
      ),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Your age"), { target: { value: "34" } });
    expect(
      screen.getByText("Priced at age 34. A birthday this year can change the premium."),
    ).toBeTruthy();
  });

  it("advances past the step the sentence answered", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <IntakeProvider chatId={null} onSubmit={() => {}} profile={DEFAULT_PROFILE}>
        <IntakeCard
          title="Cover"
          fields={["sumInsured", "insuranceProduct"]}
          submitLabel="Compare cover"
        />
      </IntakeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Tell us in one line" }));
    fireEvent.change(screen.getByLabelText("Tell us in one line"), {
      target: { value: "Sum insured R350 000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Read it" }));
    expect(screen.getByText(/We read these from your sentence/)).toBeTruthy();
    expect(screen.getByText("What kind of insurance do you need?")).toBeTruthy();
  });
});

function OpenPaste({ text }: { text: string }) {
  const quote = useQuoteDrop();
  return (
    <button type="button" onClick={() => quote.openText(text)}>
      Paste quote
    </button>
  );
}

describe("QuoteDrop pasted text confirmation", () => {
  it("shows editable rows and applies only the confirmed amount", () => {
    render(
      <QuoteDrop>
        <OpenPaste text="Monthly premium R1 250. Excess R2 500." />
      </QuoteDrop>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Paste quote" }));
    expect(screen.getByText("Check these details against your quote")).toBeTruthy();
    expect(screen.getByLabelText("Confirm rand amount for monthly premium")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Confirm rand amount for excess"), {
      target: { value: "3000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use excess" }));
    expect(
      screen
        .getAllByRole("status")
        .some((node) => (node.textContent ?? "").includes("Using excess R3")),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss pasted quote" }));
    expect(screen.queryByText("Check these details against your quote")).toBeNull();
  });
});

describe("Select search terms and groups", () => {
  it("filters by search terms and renders consecutive group headings once", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Renewal plan"
        value={undefined}
        onChange={onChange}
        searchable
        options={[
          { value: "a1", label: "Alpha Saver", group: "Alpha", searchTerms: "saver day-to-day" },
          { value: "a2", label: "Alpha Hospital", group: "Alpha", searchTerms: "hospital" },
          { value: "b1", label: "Beta Full", group: "Beta", searchTerms: "comprehensive" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Renewal plan" }));
    expect(screen.getAllByText("Alpha")).toHaveLength(1);
    expect(screen.getByText("Beta")).toBeTruthy();
    const search = screen.getByLabelText("Search renewal plan");
    fireEvent.change(search, { target: { value: "saver" } });
    expect(screen.queryByRole("option", { name: "Alpha Hospital" })).toBeNull();
    expect(screen.getByRole("option", { name: "Alpha Saver" })).toBeTruthy();
    fireEvent.change(search, { target: { value: "hospital" } });
    expect(screen.getByRole("option", { name: "Alpha Hospital" })).toBeTruthy();
    fireEvent.keyDown(search, { key: "Enter" });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("a2"));
  });

  it("shows the no-match state for an unknown search word", () => {
    render(
      <Select
        label="Renewal plan"
        value={undefined}
        onChange={() => {}}
        searchable
        options={[{ value: "a", label: "Alpha", searchTerms: "saver" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Renewal plan" }));
    fireEvent.change(screen.getByLabelText("Search renewal plan"), {
      target: { value: "zzzz" },
    });
    expect(screen.queryByRole("option")).toBeNull();
    expect(screen.getByText("No matches.")).toBeTruthy();
  });
});

describe("live panels after a what-if change", () => {
  it("shows starting figures only once the figures change", async () => {
    const { CreditLivePanel } = await import("@/components/live/CreditLivePanel");
    render(
      <QuoteProvider onOpen={() => {}} saved={[]} onSave={() => {}} onUnsave={() => {}}>
        <CreditLivePanel
          initial={{ principalZar: 50000, termMonths: 24 }}
          profile={DEFAULT_PROFILE}
          turnId="turn-h"
        />
      </QuoteProvider>,
    );
    expect(screen.getByRole("button", { name: "Reset to starting value" })).toBeTruthy();
    expect(screen.queryByText(/Starting figures:/)).toBeNull();
    const amount = screen.getByLabelText("Loan amount amount") as HTMLInputElement;
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: "75000" } });
    expect(screen.getByText(/Starting figures:/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset to starting value" }));
    expect(screen.queryByText(/Starting figures:/)).toBeNull();
  });
});
