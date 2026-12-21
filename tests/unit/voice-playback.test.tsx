// @vitest-environment jsdom
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { act, render, screen, fireEvent, cleanup, waitFor, within } from "@testing-library/react";
import { ReadAloud, VoiceSession, useVoice } from "@/components/Voice";
import { replySpeech, spokenText, startPlayback } from "@/lib/speech";

class Utterance {
  constructor(public text: string) {}
  voice?: SpeechSynthesisVoice;
  onend?: () => void;
}
const synth = {
  getVoices: () => [
    { lang: "en-US", localService: true },
    { lang: "en-ZA", localService: false },
    { lang: "en-ZA", localService: true, voiceURI: "local-za", name: "Test voice" },
  ],
  speak: vi.fn(),
  cancel: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
};
const network = vi.fn();
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("fetch", network);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("applies cloud speed before playback starts", async () => {
  const started = vi.fn();
  vi.stubGlobal("URL", { createObjectURL: () => "blob:preview", revokeObjectURL: vi.fn() });
  vi.stubGlobal(
    "Audio",
    class {
      playbackRate = 1;
      play() {
        started(this.playbackRate);
      }
      pause() {}
      removeAttribute() {}
    },
  );
  network.mockResolvedValueOnce(Response.json({}));
  const playback = startPlayback(
    "Test",
    { provider: "azure", voice: "en-ZA", speed: 1.3 },
    vi.fn(),
    vi.fn(),
  );
  await waitFor(() => expect(started).toHaveBeenCalledWith(1.3));
  playback.stop();
});
it("reads caveats and the catch before the payment with rand and cents", () => {
  const text = replySpeech(
    "See **APR**.",
    [
      {
        category: "credit",
        productId: "sample",
        provider: "Example",
        name: "Example",
        monthlyZar: 1234.01,
        finePrintCatch: "Fee of 10%",
      },
    ],
    ["Indicative only"],
  );
  expect(text).toContain("Fee of 10 percent. 1234 rand and 1 cent per month");
  expect(text.indexOf("Indicative")).toBeLessThan(text.indexOf("Fee"));
  expect(spokenText("R1,200.50/mo at 8.5% p.a.")).toBe(
    "1200 rand and 50 cents per month at 8.5 percent per year",
  );
});
it("defaults to local SA speech and ignores stale events after interruption", () => {
  render(
    <VoiceSession>
      <ReadAloud text={"Text ".repeat(70)} />
      <ReadAloud text="Second" />
    </VoiceSession>,
  );
  fireEvent.click(screen.getAllByText("Read aloud on device")[0]);
  const first = synth.speak.mock.calls[0][0];
  expect(first.voice).toMatchObject({ lang: "en-ZA", localService: true });
  fireEvent.click(screen.getByText("Pause"));
  expect(synth.pause).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Resume"));
  expect(synth.resume).toHaveBeenCalled();
  fireEvent.click(screen.getByText("Read aloud on device"));
  act(() => first.onend());
  expect(synth.speak).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText("Stop reading"));
  expect(synth.cancel).toHaveBeenCalledTimes(2);
  expect(network).not.toHaveBeenCalled();
});
it("only sends text after Azure selection and falls back on quota failure", async () => {
  network
    .mockResolvedValueOnce(Response.json({ providers: ["azure"] }))
    .mockResolvedValueOnce(new Response(null, { status: 429 }));
  render(
    <VoiceSession>
      <ReadAloud text="Hello" />
    </VoiceSession>,
  );
  fireEvent.click(screen.getByText("Voice settings"));
  fireEvent.click(screen.getByRole("button", { name: "Voice provider" }));
  fireEvent.click(await screen.findByRole("option", { name: "Azure Speech" }));
  fireEvent.click(screen.getByRole("button", { name: "Playback voice" }));
  fireEvent.click(screen.getByRole("option", { name: "Leah (SA English)" }));
  expect(network).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByLabelText(/I agree to send/));
  fireEvent.click(screen.getByText("Save settings"));
  fireEvent.click(screen.getByText("Read with Azure Speech"));
  await waitFor(() => expect(synth.speak).toHaveBeenCalledTimes(1));
  expect(JSON.parse(network.mock.calls[1][1].body)).toEqual({
    provider: "azure",
    text: "Hello",
    voice: "en-ZA-LeahNeural",
    consent: true,
  });
});

it("previews only the sample and requires fresh consent when switching services", async () => {
  network
    .mockResolvedValueOnce(Response.json({ providers: ["gemini", "elevenlabs"] }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  render(
    <VoiceSession>
      <ReadAloud text="Private details" />
    </VoiceSession>,
  );
  fireEvent.click(screen.getByText("Voice settings"));
  fireEvent.click(screen.getByRole("button", { name: "Voice provider" }));
  fireEvent.click(await screen.findByRole("option", { name: "Google Gemini" }));
  expect((screen.getByText("Preview voice") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I agree to send/));
  fireEvent.click(screen.getByRole("button", { name: "Playback voice" }));
  fireEvent.click(screen.getByRole("option", { name: "Puck" }));
  fireEvent.change(screen.getByLabelText("Speaking speed"), { target: { value: "1.3" } });
  fireEvent.click(screen.getByText("Preview voice"));
  await waitFor(() => expect(synth.speak).toHaveBeenCalledTimes(1));
  expect(synth.speak.mock.calls[0][0].rate).toBe(1.3);
  const sent = JSON.parse(network.mock.calls[1][1].body);
  expect(sent).toMatchObject({ provider: "gemini", voice: "Puck" });
  expect(sent.text).not.toContain("Private details");
  fireEvent.click(screen.getByRole("button", { name: "Voice provider" }));
  fireEvent.click(screen.getByRole("option", { name: "ElevenLabs" }));
  fireEvent.click(screen.getByRole("button", { name: "Playback voice" }));
  const playback = screen.getByRole("listbox", { name: "Playback voice" });
  expect(
    within(playback)
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["Sarah", "George", "Alice"]);
  expect(
    within(playback).getByRole("option", { name: "Sarah" }).getAttribute("aria-selected"),
  ).toBe("true");
  expect((screen.getByText("Save settings") as HTMLButtonElement).disabled).toBe(true);
  expect(network).toHaveBeenCalledTimes(2);
});

it("reads newly submitted turns without opening a microphone in automatic mode", async () => {
  network.mockResolvedValueOnce(Response.json({ providers: [] }));
  function Send() {
    const session = useVoice();
    return <button onClick={() => session?.prepare()}>Send</button>;
  }
  const desk = (id: string) => (
    <VoiceSession latest={id}>
      <ReadAloud text={id} id={id} />
      <Send />
    </VoiceSession>
  );
  const { rerender } = render(desk("previous"));
  fireEvent.click(screen.getByText("Voice settings"));
  await screen.findByText("Only device voices are available.");
  fireEvent.click(screen.getByLabelText("Automatically read replies"));
  fireEvent.click(screen.getByText("Save settings"));
  expect(synth.speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Send"));
  await act(async () => rerender(desk("new")));
  expect(synth.speak.mock.calls[0][0].text).toBe("new");
  expect(network).toHaveBeenCalledTimes(1);
});
