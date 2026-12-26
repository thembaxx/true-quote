"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Microphone } from "@phosphor-icons/react/dist/csr/Microphone";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";
import { BET_VOICE } from "@/lib/bets";
import { speechRecognitionCtor, type SpeechRecognitionLike } from "@/lib/recognition";
import { useVoice } from "./Voice";

const subscribe = () => () => {};
const available = () => Boolean(BET_VOICE && speechRecognitionCtor());
const unavailable = () => false;
const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.,?!]+$/, "")
    .replace(/[-\s]+/g, " ")
    .trim()
    .replace(/^(?:compare|show me|show|try|switch to) (?:the )?/, "");

export function ComparisonMic({
  choices,
  choose,
}: {
  choices: { value: string; label: string; aliases?: string[] }[];
  choose: (value: string) => void;
}) {
  const session = useVoice();
  const enabled = useSyncExternalStore(subscribe, available, unavailable);
  const stop = useRef<(() => void) | null>(null);
  const [status, say] = useState("");
  const [active, setActive] = useState(false);
  const [open, setOpen] = useState(false);
  const [preview, show] = useState("");
  useEffect(() => () => stop.current?.(), []);
  if (!enabled || !session) return null;
  function listen() {
    if (stop.current) {
      stop.current();
      return;
    }
    const Ctor = speechRecognitionCtor();
    if (!Ctor || !session) return;
    let mic: SpeechRecognitionLike;
    try {
      mic = new Ctor();
    } catch {
      say("Voice unavailable. Choose an option from the list.");
      return;
    }
    mic.lang = "en-ZA";
    mic.continuous = false;
    mic.interimResults = true;
    const cancel = () => finish("");
    const release = session.register(cancel);
    function finish(note: string) {
      if (stop.current !== cancel) return;
      stop.current = null;
      release();
      mic.onresult = null;
      mic.onend = mic.onerror = mic.onaudiostart = null;
      try {
        if (mic.abort) mic.abort();
        else mic.stop();
      } catch {
        /* Already stopped. */
      }
      setActive(false);
      show("");
      say(note);
    }
    stop.current = cancel;
    mic.onaudiostart = () => {
      if (stop.current === cancel) say("Listening…");
    };
    mic.onresult = (event) => {
      if (stop.current !== cancel) return;
      const results = Array.from(event.results);
      const words = results
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (!results.length || results.some((r) => r.isFinal !== true)) {
        show(words.slice(-100));
        return;
      }
      const matches = choices.filter((c) =>
        [c.label, ...(c.aliases ?? [])].some((a) => normalise(a) === normalise(words)),
      );
      if (matches.length !== 1) {
        finish("Choose one of the listed options or say its full name.");
        return;
      }
      finish("Showing " + matches[0].label + ".");
      choose(matches[0].value);
    };
    mic.onend = () => finish("No selection made. Try again or use the list.");
    mic.onerror = () => finish("Voice unavailable. Choose an option from the list.");
    setActive(true);
    say("Opening microphone…");
    try {
      mic.start();
    } catch {
      finish("Voice unavailable. Choose an option from the list.");
    }
  }
  if (!open)
    return (
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 justify-self-start font-medium text-ink underline-offset-4 hover:underline"
        onClick={() => setOpen(true)}
        aria-expanded={false}
      >
        <Microphone aria-hidden weight="bold" />
        Compare by voice
      </button>
    );
  return (
    <div className="space-y-1">
      <p className="text-ink-muted">
        Say “{choices.find((c) => c.value !== choices[0]?.value)?.label ?? choices[0]?.label}” in
        English. Your browser may send audio to its speech service.
      </p>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-inset px-4 font-medium text-ink aria-pressed:bg-accent-fill aria-pressed:text-on-accent"
        onClick={listen}
        aria-pressed={active}
      >
        {active ? <Stop aria-hidden weight="fill" /> : <Microphone aria-hidden weight="bold" />}
        {active ? "Cancel listening" : "Start listening"}
      </button>
      <button
        type="button"
        className="min-h-11 px-3 text-ink-muted hover:text-ink"
        onClick={() => {
          stop.current?.();
          say("");
          setOpen(false);
        }}
      >
        Close
      </button>
      <p role="status">{status}</p>
      {preview && <p className="wrap-anywhere text-ink-muted">{preview}</p>}
    </div>
  );
}
