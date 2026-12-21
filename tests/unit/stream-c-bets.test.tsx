// @vitest-environment jsdom
// Stream C bet prototypes (plans/037): the flags parse strictly, the photo
// panel never uploads and only fills the composer from a rate-table row, and
// voice appends a transcript to the draft without ever sending it. The bets
// module is mocked on here; parseBetFlag itself stays the real function.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

vi.mock("@/lib/bets", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/bets")>();
  return { ...actual, BET_PHOTO: true, BET_VOICE: true, BET_WHATSAPP: true };
});

import { parseBetFlag } from "@/lib/bets";
import { VoiceSession, ReadAloud } from "@/components/Voice";
import { IntentBar } from "@/components/IntentBar";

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

type StubResult = ArrayLike<{ transcript: string }>;
type StubEvent = { resultIndex?: number; results: ArrayLike<StubResult> };

class StubRecognition {
  static instances: StubRecognition[] = [];

  lang = "";
  continuous = false;
  interimResults = false;
  onaudiostart: (() => void) | null = null;
  onaudioend: (() => void) | null = null;
  onresult: ((event: StubEvent) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.onend?.();
  });

  constructor() {
    StubRecognition.instances.push(this);
  }
}

function stubSpeechRecognition() {
  (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = StubRecognition;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  StubRecognition.instances = [];
  delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
});

describe("bet flag parsing", () => {
  it("is on only for the exact value 1", () => {
    expect(parseBetFlag("1")).toBe(true);
    expect(parseBetFlag("true")).toBe(false);
    expect(parseBetFlag("0")).toBe(false);
    expect(parseBetFlag("")).toBe(false);
    expect(parseBetFlag(" 1")).toBe(false);
    expect(parseBetFlag(undefined)).toBe(false);
  });
});

describe("photo intake prototype", () => {
  it("fills the composer from a rate-table row and sends nothing", () => {
    stubMatchMedia();
    const onSubmit = vi.fn();
    render(<IntentBar busy={false} streaming={false} onSubmit={onSubmit} onStop={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Composer options" }));
    const input = screen.getByLabelText("Add a photo of your current cover") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.accept).toBe("image/*");
    expect(input.getAttribute("capture")).toBe("environment");

    fireEvent.change(input, {
      target: { files: [new File(["card"], "card.jpg", { type: "image/jpeg" })] },
    });

    fireEvent.click(screen.getByRole("button", { name: "Current cover in the photo" }));
    const list = screen.getByRole("listbox", { name: "Current cover in the photo" });
    const labels = within(list)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(labels).toEqual([
      ...MEDICAL_PLANS.map((plan) => `${plan.scheme} ${plan.plan}`),
      "Not in these tables",
    ]);

    fireEvent.click(within(list).getByRole("option", { name: "Medihelp MedMove" }));
    fireEvent.click(screen.getByRole("button", { name: "Fill the composer with this cover" }));

    const field = screen.getByLabelText("What are you comparing?") as HTMLTextAreaElement;
    expect(field.value).toBe(
      "My current cover is Medihelp MedMove. Compare medical aid for my household.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Current cover in the photo")).toBeNull();
  });

  it("fills the not-in-tables wording when no row matches", () => {
    stubMatchMedia();
    const onSubmit = vi.fn();
    render(<IntentBar busy={false} streaming={false} onSubmit={onSubmit} onStop={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Composer options" }));
    const input = screen.getByLabelText("Add a photo of your current cover") as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["card"], "card.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Fill the composer with this cover" }));

    const field = screen.getByLabelText("What are you comparing?") as HTMLTextAreaElement;
    expect(field.value).toBe(
      "My current cover is not in your tables. Compare medical aid for my household.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("voice intake prototype", () => {
  it("appends a transcript in the chosen language and never sends it", () => {
    stubMatchMedia();
    stubSpeechRecognition();
    const onSubmit = vi.fn();
    render(<IntentBar busy={false} streaming={false} onSubmit={onSubmit} onStop={() => {}} />);

    const field = screen.getByLabelText("What are you comparing?") as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: "Compare" } });

    fireEvent.click(screen.getByRole("button", { name: "Composer options" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice input options" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice input language" }));
    fireEvent.click(screen.getByRole("option", { name: "isiZulu" }));
    fireEvent.click(screen.getByRole("button", { name: "Start voice input" }));

    const recognition = StubRecognition.instances.at(-1);
    expect(recognition?.lang).toBe("zu-ZA");
    expect(recognition?.interimResults).toBe(true);
    expect(screen.getByText("Opening microphone…")).toBeTruthy();
    act(() => recognition?.onaudiostart?.());
    expect(screen.getByText(/Listening\. Choose/)).toBeTruthy();
    const partial = Object.assign([{ transcript: "temporary words" }], { isFinal: false });
    act(() => recognition?.onresult?.({ results: [partial] }));
    expect(screen.getByText(/temporary words/)).toBeTruthy();
    expect(field.value).toBe("Compare");
    act(() => recognition?.onresult?.({ results: [] }));
    expect(screen.queryByText(/temporary words/)).toBeNull();
    act(() => {
      recognition?.onresult?.({
        resultIndex: 0,
        results: [[{ transcript: " ukuqhathanisa usizo lwezempilo " }]],
      });
    });
    expect(field.value).toBe("Compare ukuqhathanisa usizo lwezempilo");
    act(() =>
      recognition?.onresult?.({
        results: [[{ transcript: "ukuqhathanisa usizo lwezempilo" }], partial],
      }),
    );
    expect(field.value).toBe("Compare ukuqhathanisa usizo lwezempilo");
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Stop voice input" }));
    expect(recognition?.stop).toHaveBeenCalled();
    expect(screen.queryByText(/temporary words/)).toBeNull();
  });

  it("speaks only the new turn, then captures a follow-up for review", async () => {
    stubMatchMedia();
    stubSpeechRecognition();
    const onSubmit = vi.fn();
    const speak = vi.fn();
    vi.stubGlobal("SpeechSynthesisUtterance", class {});
    vi.stubGlobal("speechSynthesis", {
      speak,
      cancel: vi.fn(),
      getVoices: () => [{ localService: true, lang: "en-ZA" }],
    });
    const desk = (id: string) => (
      <VoiceSession latest={id}>
        <ReadAloud id={id} text={id} />
        <IntentBar busy={false} streaming={false} onSubmit={onSubmit} onStop={() => {}} />
      </VoiceSession>
    );
    const { rerender } = render(desk("old"));
    fireEvent.click(screen.getByRole("button", { name: "Composer options" }));
    fireEvent.click(screen.getByLabelText("Voice input options"));
    fireEvent.click(screen.getByLabelText("Voice mode"));
    expect(speak).not.toHaveBeenCalled();
    const field = screen.getByLabelText("What are you comparing?") as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: "Compare" } });
    fireEvent.submit(field.form!);
    await act(async () => {
      rerender(desk("new"));
    });
    expect(speak).toHaveBeenCalledTimes(1);
    expect(StubRecognition.instances).toHaveLength(0);
    act(() => speak.mock.calls[0][0].onend());
    const mic = StubRecognition.instances.at(-1);
    expect(mic?.start).toHaveBeenCalled();
    act(() => mic?.onresult?.({ results: [[{ transcript: "another question" }]] }));
    expect(field.value).toBe("another question");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText("Voice mode"));
    expect(mic?.stop).toHaveBeenCalled();
  });

  it("shows a denied microphone error in the status line", () => {
    stubMatchMedia();
    stubSpeechRecognition();
    render(<IntentBar busy={false} streaming={false} onSubmit={vi.fn()} onStop={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Composer options" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice input options" }));
    fireEvent.click(screen.getByRole("button", { name: "Start voice input" }));
    const recognition = StubRecognition.instances.at(-1);
    act(() => {
      recognition?.onerror?.({ error: "not-allowed" });
    });
    expect(screen.getByRole("status").textContent).toMatch(/Microphone access was denied/);
  });

  it("renders no voice controls where SpeechRecognition is unsupported", () => {
    stubMatchMedia();
    render(<IntentBar busy={false} streaming={false} onSubmit={vi.fn()} onStop={() => {}} />);

    expect(screen.queryByRole("button", { name: "Start voice input" })).toBeNull();
    expect(screen.queryByLabelText("Voice input language")).toBeNull();
  });
});
