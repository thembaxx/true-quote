// @vitest-environment jsdom
// Stream C bet prototypes (plans/037): the flags parse strictly, the photo
// panel never uploads and only fills the composer from a rate-table row, and
// voice appends a transcript to the draft without ever sending it. The bets
// module is mocked on here; parseBetFlag itself stays the real function.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

vi.mock("@/lib/bets", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/bets")>();
  return { ...actual, BET_PHOTO: true, BET_VOICE: true, BET_WHATSAPP: true };
});

import { parseBetFlag } from "@/lib/bets";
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

    const input = screen.getByLabelText("Add a photo of your current cover") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.accept).toBe("image/*");
    expect(input.getAttribute("capture")).toBe("environment");

    fireEvent.change(input, {
      target: { files: [new File(["card"], "card.jpg", { type: "image/jpeg" })] },
    });

    const select = screen.getByLabelText("Current cover in the photo") as HTMLSelectElement;
    const labels = [...select.options].map((option) => option.textContent);
    expect(labels).toEqual([
      ...MEDICAL_PLANS.map((plan) => `${plan.scheme} ${plan.plan}`),
      "Not in these tables",
    ]);

    fireEvent.change(select, { target: { value: "medihelp-medmove" } });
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

    fireEvent.change(screen.getByLabelText("Voice input language"), {
      target: { value: "zu-ZA" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start voice input" }));

    const recognition = StubRecognition.instances.at(-1);
    expect(recognition?.lang).toBe("zu-ZA");
    act(() => {
      recognition?.onresult?.({
        resultIndex: 0,
        results: [[{ transcript: " ukuqhathanisa usizo lwezempilo " }]],
      });
    });
    expect(field.value).toBe("Compare ukuqhathanisa usizo lwezempilo");
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Stop voice input" }));
    expect(recognition?.stop).toHaveBeenCalled();
  });

  it("shows a denied microphone error in the status line", () => {
    stubMatchMedia();
    stubSpeechRecognition();
    render(<IntentBar busy={false} streaming={false} onSubmit={vi.fn()} onStop={() => {}} />);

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
