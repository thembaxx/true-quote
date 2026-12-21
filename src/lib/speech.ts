import type { InlineOffer } from "./inline-result";
import { formatZar } from "./engine/money";

export const providerNames = {
  device: "On this device",
  azure: "Azure Speech",
  gemini: "Google Gemini",
  elevenlabs: "ElevenLabs",
};
export type Provider = keyof typeof providerNames;
export type PlaybackOptions = { provider: Provider; voice: string; speed: number };
export const defaultPlayback: PlaybackOptions = { provider: "device", voice: "", speed: 1 };
export const cloudVoices: Record<Exclude<Provider, "device">, Record<string, string>> = {
  gemini: { Kore: "Kore", Puck: "Puck", Aoede: "Aoede", Charon: "Charon" },
  elevenlabs: {
    // Premade voices only. The first entry is the provider default.
    EXAVITQu4vr4xnSDxMaL: "Sarah",
    JBFqnCBsd6RMkjVDRZzb: "George",
    Xb7hH8MSUJpSbSDYk0k2: "Alice",
  },
  azure: {
    "en-ZA-LeahNeural": "Leah (SA English)",
    "en-ZA-LukeNeural": "Luke (SA English)",
    "af-ZA-AdriNeural": "Adri (Afrikaans)",
    "af-ZA-WillemNeural": "Willem (Afrikaans)",
    "zu-ZA-ThandoNeural": "Thando (isiZulu)",
    "zu-ZA-ThembaNeural": "Themba (isiZulu)",
  },
};

export function spokenText(text: string) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*#`•·]/g, " ")
    .replace(
      /\b(?:R|ZAR)[ \u00a0\u202f]*(-?\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+|-?\d+)(?:[.,](\d{1,2})(?!\d))?(?!\d)/gi,
      (_, amount: string, fraction?: string) => {
        const cents = Number(fraction?.padEnd(2, "0") ?? 0);
        return (
          amount.replace(/[ ,\u00a0\u202f]/g, "") +
          " rand" +
          (cents ? " and " + cents + (cents === 1 ? " cent" : " cents") : "")
        );
      },
    )
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/\/mo(?:nth)?\b/gi, " per month")
    .replace(/\bp\.a\.(?=\s|$)/gi, "per year")
    .replace(/\bAPR\b/g, "annual percentage rate")
    .replace(/\bVAT\b/g, "value added tax")
    .replace(/\bGP\b/g, "general practitioner")
    .replace(/\s+/g, " ")
    .trim();
}

export function replySpeech(text: string, offers: InlineOffer[], caveats: string[]) {
  const rows = offers.map((o) =>
    [o.provider, o.name, o.finePrintCatch, formatZar(o.monthlyZar) + " per month"]
      .filter(Boolean)
      .join(". "),
  );
  return spokenText([...caveats, ...rows, text].filter(Boolean).join(". "));
}

export type PlaybackState = "loading" | "playing" | "paused" | "idle";
export function startPlayback(
  text: string,
  { provider, voice, speed }: PlaybackOptions,
  update: (state: PlaybackState, note: string) => void,
  finished: () => void,
) {
  const controller = new AbortController();
  let audio: HTMLAudioElement | undefined;
  let url: string | undefined;
  let local = false;
  let note = "";
  let paused = false;
  let pendingChunk: (() => void) | undefined;
  const synth = window.speechSynthesis;
  function release() {
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio = undefined;
    }
    if (url) {
      URL.revokeObjectURL(url);
      url = undefined;
    }
  }
  function stop() {
    if (controller.signal.aborted) return;
    controller.abort();
    release();
    if (local && synth) {
      synth.cancel();
      if (paused) synth.resume();
    }
  }
  function done(error = "") {
    if (controller.signal.aborted) return;
    stop();
    update("idle", error);
    if (!error) finished();
  }
  function device() {
    if (controller.signal.aborted || local) return;
    release();
    local = true;
    if (provider !== "device")
      note = providerNames[provider] + " unavailable. Using a device voice.";
    // Some browsers populate the local voice list asynchronously.
    if (synth && !synth.getVoices().length && synth.addEventListener) {
      const timer = window.setTimeout(ready, 1200);
      function ready() {
        window.clearTimeout(timer);
        synth.removeEventListener("voiceschanged", ready);
        if (!controller.signal.aborted) speakLocal();
      }
      synth.addEventListener("voiceschanged", ready);
      return;
    }
    speakLocal();
  }
  function speakLocal() {
    const voices = synth?.getVoices().filter((v) => v.localService);
    const language = provider === "azure" ? voice.slice(0, 5) : "en-ZA";
    const selected =
      (provider === "device" && voice ? voices?.find((v) => v.voiceURI === voice) : undefined) ??
      voices?.find((v) => v.lang.replace("_", "-").toLowerCase() === language.toLowerCase()) ??
      voices?.find((v) => /^en[-_]/i.test(v.lang));
    if (!selected || !window.SpeechSynthesisUtterance) {
      done("No local voice available. Install an English voice or read the text here.");
      return;
    }
    // Short utterances also avoid browser timeouts on long comparisons.
    const chunks = text.match(/.{1,180}(?:\s|$)|.{1,180}/g) ?? [];
    function next() {
      if (controller.signal.aborted || !selected) return;
      if (paused) {
        pendingChunk = next;
        return;
      }
      const chunk = chunks.shift();
      if (!chunk) {
        done();
        return;
      }
      const speech = new SpeechSynthesisUtterance(chunk);
      speech.rate = speed;
      speech.voice = selected;
      speech.lang = selected.lang;
      speech.onend = next;
      speech.onerror = () => done("Playback stopped. Try again or read the text here.");
      update("playing", note);
      try {
        synth.speak(speech);
      } catch {
        done("Device playback unavailable. Read the text here.");
      }
    }
    next();
  }
  async function cloud() {
    try {
      const response = await fetch("/api/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, text, voice, consent: true }),
        signal: controller.signal,
      });
      if (!response.ok) return device();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      audio = new Audio(url);
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
      audio.onended = () => done();
      audio.onerror = device;
      await audio.play();
      if (!controller.signal.aborted && !local) update("playing", "");
    } catch {
      device();
    }
  }
  if (provider !== "device" && text.length <= 4000) void cloud();
  else device();
  return {
    stop,
    toggle() {
      if (controller.signal.aborted) return;
      paused = !paused;
      if (audio) {
        if (paused) audio.pause();
        else void audio.play().catch(device);
      } else if (local) {
        if (paused) synth.pause();
        else {
          synth.resume();
          if (pendingChunk) {
            const resume = pendingChunk;
            pendingChunk = undefined;
            resume();
            return;
          }
        }
      }
      update(paused ? "paused" : "playing", note);
    },
  };
}
