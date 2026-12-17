"use client";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { SpeakerHigh, Pause, Play, Stop } from "@phosphor-icons/react";
import { Sheet } from "./ui/Sheet";
import { BET_VOICE } from "@/lib/bets";
import {
  defaultPlayback,
  providerNames,
  cloudVoices,
  startPlayback,
  type PlaybackState,
  type PlaybackOptions,
  type Provider,
} from "@/lib/speech";

type Session = {
  options: PlaybackOptions;
  autoRead: boolean;
  save: (options: PlaybackOptions, autoRead: boolean, conversation: boolean) => void;
  conversation: boolean;
  changeMode: (enabled: boolean) => void;
  prepare: () => void;
  claim: (id: string) => boolean;
  interrupt: () => void;
  openSettings: () => void;
  register: (stop: () => void) => () => void;
  followUp: () => void;
  capture: (fn: (start: boolean) => void) => () => void;
};
const VoiceContext = createContext<Session | null>(null);
export function useVoice() {
  return useContext(VoiceContext);
}

export function VoiceSession({ children, latest }: { children: ReactNode; latest?: string }) {
  const [options, choose] = useState(defaultPlayback);
  const [autoRead, setAutoRead] = useState(false);
  const [conversation, setMode] = useState(false);
  const waiting = useRef<string | null>(null);
  const current = useRef<(() => void) | null>(null);
  const mic = useRef<((start: boolean) => void) | null>(null);
  const interrupt = useCallback(() => {
    waiting.current = null;
    current.current?.();
    current.current = null;
  }, []);
  const capture = useCallback((fn: (start: boolean) => void) => {
    mic.current = fn;
    return () => {
      if (mic.current === fn) mic.current = null;
    };
  }, []);
  const changeMode = useCallback(
    (enabled: boolean) => {
      interrupt();
      if (!enabled) mic.current?.(false);
      setMode(enabled);
    },
    [interrupt],
  );
  useEffect(() => {
    function hide() {
      if (document.hidden) {
        changeMode(false);
        choose(defaultPlayback);
        setAutoRead(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      interrupt();
    };
  }, [changeMode, interrupt]);
  const session: Session = {
    options,
    autoRead,
    save(value, automatic, mode) {
      changeMode(mode);
      choose(value);
      setAutoRead(automatic);
    },
    conversation,
    changeMode,
    capture,
    interrupt,
    openSettings() {
      interrupt();
      mic.current?.(false);
    },
    prepare() {
      interrupt();
      mic.current?.(false);
      if (autoRead || conversation) waiting.current = latest ?? "";
    },
    claim(id) {
      if (
        (!conversation && !autoRead) ||
        waiting.current === null ||
        waiting.current === id ||
        latest !== id
      )
        return false;
      waiting.current = null;
      return true;
    },
    register(stop) {
      interrupt();
      mic.current?.(false);
      current.current = stop;
      return () => {
        if (current.current === stop) current.current = null;
      };
    },
    followUp() {
      if (conversation && !document.hidden) mic.current?.(true);
    },
  };
  return <VoiceContext.Provider value={session}>{children}</VoiceContext.Provider>;
}

const action =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xs px-2 text-body font-medium text-accent hover:bg-muted focus-visible:outline-2 focus-visible:outline-accent";

export function ReadAloud({
  text,
  id,
  onActive,
}: {
  text: string;
  id?: string;
  onActive?: (active: boolean) => void;
}) {
  const session = useVoice();
  const [state, setState] = useState<PlaybackState>("idle");
  const [note, say] = useState("");

  const player = useRef<ReturnType<typeof startPlayback> | null>(null);
  const unregister = useRef<(() => void) | null>(null);
  const active = state !== "idle";
  const options = session?.options ?? defaultPlayback;
  function stop() {
    player.current?.stop();
    player.current = null;
    unregister.current?.();
    setState("idle");
    say("");
    onActive?.(false);
  }
  function play(auto = false) {
    unregister.current = session?.register(stop) ?? null;
    setState("loading");
    say("");
    onActive?.(true);
    player.current = startPlayback(
      text,
      options,
      (next, message) => {
        setState(next);
        say(message);
        if (next === "idle") {
          unregister.current?.();
          onActive?.(false);
        }
      },
      () => {
        if (auto) session?.followUp();
      },
    );
  }
  useEffect(() => {
    // Wait for mount effects (including the composer's microphone handler) to settle.
    let disposed = false;
    if (id && session && (session.autoRead || session.conversation))
      queueMicrotask(() => {
        if (!disposed && session.claim(id)) play(true);
      });
    return () => {
      disposed = true;
    };
  });
  useEffect(
    () => () => {
      player.current?.stop();
      unregister.current?.();
    },
    [text],
  );
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-body text-ink">
      {active ? (
        <>
          {state !== "loading" && (
            <button className={action} type="button" onClick={() => player.current?.toggle()}>
              {state === "paused" ? <Play aria-hidden /> : <Pause aria-hidden />}
              {state === "paused" ? "Resume" : "Pause"}
            </button>
          )}
          <button className={action} type="button" onClick={stop}>
            <Stop aria-hidden />
            Stop reading
          </button>
        </>
      ) : (
        <button className={action} type="button" onClick={() => play()}>
          <SpeakerHigh aria-hidden />
          {options.provider === "device"
            ? "Read aloud on device"
            : "Read with " + providerNames[options.provider]}
        </button>
      )}
      {session && <VoiceSettings />}
      {(note || state === "loading") && (
        <p role="status" className="basis-full text-ink-subtle">
          {note || "Preparing audio…"}
        </p>
      )}
    </div>
  );
}

export function VoiceSettings() {
  const session = useVoice();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  if (!session) return null;
  return (
    <>
      <button
        type="button"
        ref={opener}
        aria-haspopup="dialog"
        className={action}
        onClick={() => {
          session.openSettings();
          setOpen(true);
        }}
      >
        Voice settings
      </button>
      {open && <Settings session={session} close={close} opener={() => opener.current} />}
    </>
  );
}

const field =
  "block min-h-11 w-full min-w-0 rounded-input border border-line-strong bg-shell px-3 text-field text-ink";
function Settings({
  session,
  close,
  opener,
}: {
  session: Session;
  close: () => void;
  opener: () => HTMLElement | null;
}) {
  const [options, setOptions] = useState(session.options);
  const [automatic, setAutomatic] = useState(session.autoRead);
  const [conversation, setConversation] = useState(session.conversation);
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [consent, setConsent] = useState(session.options.provider !== "device");
  const [note, say] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const sample = useRef<ReturnType<typeof startPlayback> | null>(null);
  const { provider, voice, speed } = options;
  const local = provider === "device";
  const canListen =
    BET_VOICE && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
  useEffect(() => {
    const controller = new AbortController();
    const synth = window.speechSynthesis;
    function refresh() {
      setVoices(synth?.getVoices().filter((v) => v.localService) ?? []);
    }
    refresh();
    synth?.addEventListener?.("voiceschanged", refresh);
    void fetch("/api/speech", { signal: controller.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((data) =>
        setProviders(
          Object.keys(cloudVoices).filter((p) => data.providers?.includes(p)) as Provider[],
        ),
      )
      .catch(() => setProviders([]));
    function hide() {
      if (document.hidden) close();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      controller.abort();
      synth?.removeEventListener?.("voiceschanged", refresh);
      sample.current?.stop();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [close]);
  function stop() {
    sample.current?.stop();
    sample.current = null;
    setPreviewing(false);
    say("");
  }
  function preview() {
    if (previewing) {
      stop();
      return;
    }
    setPreviewing(true);
    say("Preparing preview…");
    sample.current = startPlayback(
      "Welcome to QuoteDesk. Check the fees and exclusions before comparing monthly payments.",
      options,
      (state, message) => {
        say(message || (state === "loading" ? "Preparing preview…" : ""));
        if (state === "idle") setPreviewing(false);
      },
      () => {},
    );
  }
  const ready = local || Boolean(providers?.includes(provider) && consent);
  return (
    <Sheet
      open
      title="Voice settings"
      onClose={close}
      returnFocus={opener}
      footer={
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            stop();
            session.save(options, automatic, conversation);
            close();
          }}
          className="min-h-11 w-full rounded-control bg-accent-fill px-4 font-medium text-on-accent disabled:opacity-50"
        >
          Save settings
        </button>
      }
    >
      <div className="space-y-4 text-body text-ink">
        <label className="block space-y-1">
          <span className="font-medium">Voice provider</span>
          <select
            className={field}
            value={provider}
            onChange={(event) => {
              stop();
              const next = event.target.value as Provider;
              setConsent(false);
              setOptions({
                provider: next,
                voice: next === "device" ? "" : Object.keys(cloudVoices[next])[0],
                speed,
              });
            }}
          >
            <option value="device">On this device</option>
            {(Object.keys(cloudVoices) as Provider[])
              .filter((p) => providers?.includes(p) || p === provider)
              .map((p) => (
                <option key={p} value={p}>
                  {providerNames[p]}
                </option>
              ))}
          </select>
        </label>
        {!providers ? (
          <p role="status">Checking cloud voices…</p>
        ) : !providers.length ? (
          <p className="text-ink-subtle">Only device voices are available.</p>
        ) : null}
        {!local && (
          <label className="flex min-h-11 items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0"
              checked={consent}
              onChange={(e) => {
                stop();
                setConsent(e.target.checked);
              }}
            />
            <span>
              I agree to send playback text, including any health and financial details, to{" "}
              {provider === "azure" ? "Microsoft" : provider === "gemini" ? "Google" : "ElevenLabs"}{" "}
              for this session. Previews send a sample sentence.
            </span>
          </label>
        )}
        <label className="block space-y-1">
          <span className="font-medium">Playback voice</span>
          <select
            className={field}
            value={voice}
            onChange={(e) => {
              stop();
              setOptions({ ...options, voice: e.target.value });
            }}
          >
            {local ? (
              <>
                <option value="">Automatic (prefer SA English)</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </>
            ) : (
              Object.entries(cloudVoices[provider]).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))
            )}
          </select>
        </label>
        <label className="block">
          <span className="flex justify-between font-medium">
            Speaking speed <span className="tabular-nums">{speed.toFixed(1)}×</span>
          </span>
          <input
            aria-label="Speaking speed"
            className="block min-h-11 w-full"
            type="range"
            min="0.6"
            max="1.6"
            step="0.1"
            value={speed}
            onChange={(e) => {
              stop();
              setOptions({ ...options, speed: Number(e.target.value) });
            }}
          />
          <span className="flex justify-between text-ink-subtle">
            <span>Slower</span>
            <span>Faster</span>
          </span>
        </label>
        <button
          type="button"
          disabled={!ready}
          className={action + " disabled:opacity-50"}
          onClick={preview}
        >
          {previewing ? <Stop aria-hidden /> : <Play aria-hidden />}
          {previewing ? "Stop preview" : "Preview voice"}
        </button>
        {note && <p role="status">{note}</p>}
        <div className="border-t border-line pt-2">
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5"
              checked={automatic || conversation}
              disabled={conversation}
              onChange={(e) => setAutomatic(e.target.checked)}
            />
            Automatically read replies
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5"
              checked={conversation}
              disabled={!canListen}
              onChange={(e) => setConversation(e.target.checked)}
            />
            Conversational voice mode
          </label>
          <p className="text-ink-subtle">
            {canListen
              ? "Voice mode reads replies, then listens for your next question. Your browser may send audio to its speech service. Review the draft before sending."
              : "Speech recognition is unavailable here. You can still type and listen to replies."}
          </p>
        </div>
      </div>
    </Sheet>
  );
}
