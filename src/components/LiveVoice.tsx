"use client";

import { experimental_useRealtime as useRealtime } from "@ai-sdk/react";
import { google } from "@ai-sdk/google";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { callDuration, liveConfig, liveModel, careEvents } from "@/lib/realtime";
import type { LiveResult } from "@/lib/live-comparison";
import { formatZar } from "@/lib/engine/money";
import { VoiceBloom } from "./VoiceBloom";
import { BalanceChart } from "./BalanceChart";
import { readRand, terms } from "@/lib/entry-values";
import { useVoice } from "./Voice";

type Comparison = Extract<LiveResult, { rows: unknown }>;
// Keep chart points local. Send only the comparison the caller can read.
function spokenResult(result: LiveResult) {
  if ("error" in result) return result;
  return {
    ...result,
    rows: result.rows.map(({ provider, name, finePrintCatch, monthlyZar, details }) => ({
      provider,
      name,
      finePrintCatch,
      monthlyZar,
      details,
    })),
  };
}
const button =
  "min-h-12 rounded-full bg-inset px-4 font-semibold motion-safe:transition-transform active:scale-95 disabled:opacity-50";
const primary =
  "min-h-14 rounded-full bg-accent-fill px-5 font-semibold text-on-accent motion-safe:transition-transform active:scale-95";

function LiveWidget({
  result,
  adjust,
}: {
  result: Comparison;
  adjust: (input: Comparison["input"]) => void;
}) {
  const { input, rows } = result;
  const choices = input.kind === "credit" ? terms.personal.choices : terms.home.choices;
  const cardField =
    input.kind === "credit-card-limit"
      ? "desiredLimitZar"
      : input.kind === "credit-card-payoff"
        ? "monthlyPaymentZar"
        : null;
  const [amount, setAmount] = useState("");
  const rand = readRand(amount);
  return (
    <section aria-label="Live comparison" className="grid gap-3">
      <h3 className="text-title-2 font-semibold tracking-tight">{result.title}</h3>
      {input.budgetZar !== undefined && (
        <p>Monthly budget {formatZar(input.budgetZar)}. Check each amount against your budget.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {input.kind === "insurance" &&
          [0, 1, 2, 3].map((claims) => (
            <button
              type="button"
              className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
              key={claims}
              aria-pressed={claims === input.claims}
              onClick={() => adjust({ ...input, claims })}
            >
              {claims} claim{claims === 1 ? "" : "s"}
            </button>
          ))}
        {input.kind === "medical" &&
          careEvents.map((care) => (
            <button
              type="button"
              className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
              key={care}
              aria-pressed={input.care === care}
              onClick={() => adjust({ ...input, care })}
            >
              {care === "gp_visit" ? "GP visit" : care.replaceAll("_", " ")}
            </button>
          ))}
        {(input.kind === "credit" || input.kind === "home-loan") &&
          choices.map((termMonths) => (
            <button
              type="button"
              key={termMonths}
              className={button + " aria-pressed:bg-accent-fill aria-pressed:text-on-accent"}
              aria-pressed={input.termMonths === termMonths}
              onClick={() => adjust({ ...input, termMonths })}
            >
              {termMonths} mo
            </button>
          ))}
      </div>
      {cardField && (
        <div className="grid gap-2">
          <label className="grid gap-1">
            {cardField === "desiredLimitZar"
              ? "New card limit in rand"
              : "New monthly payment in rand"}
            <input
              className="min-h-12 rounded-input bg-inset px-4"
              inputMode="decimal"
              placeholder={String(input[cardField])}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <button
            type="button"
            className={button}
            disabled={rand === null || rand < 100 || rand > 1000000}
            onClick={() => {
              if (rand !== null) {
                adjust({ ...input, [cardField]: rand });
                setAmount("");
              }
            }}
          >
            Update comparison
          </button>
        </div>
      )}
      {result.notes.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            How these estimates work
          </summary>
          {result.notes.map((note) => (
            <p className="mb-2" key={note}>
              {note}
            </p>
          ))}
        </details>
      )}
      {rows.map((row) => (
        <article key={row.productId} className="grid gap-2 border-t border-line py-4">
          <h4 className="font-semibold">
            {row.provider} · {row.name}
          </h4>
          <p className="border-l-2 border-line-strong pl-3">{row.finePrintCatch}</p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <strong className="text-title-2 tabular-nums">{formatZar(row.monthlyZar)}</strong>
            <span className="text-ink-muted">{result.basis}</span>
          </div>
          <dl>
            {Object.entries(row.details).map(([label, value]) => (
              <div className="flex flex-wrap justify-between gap-x-3 py-1" key={label}>
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {!!row.balanceTrend?.length && <BalanceChart points={row.balanceTrend} />}
        </article>
      ))}
    </section>
  );
}

export default function LiveVoice({ onEnd }: { onEnd: () => void }) {
  const voice = useVoice();
  const model = useMemo(() => google.experimental_realtime(liveModel), []);
  const [phase, setPhase] = useState<"ready" | "active" | "failed">("ready");
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [result, setResult] = useState<LiveResult>();
  const [busy, setBusy] = useState(false);
  const response = useRef("");
  const caption = useRef("");
  const silenced = useRef<string | null>(null);
  const [seconds, setSeconds] = useState(callDuration / 1000);
  const pending = useRef<AbortController | null>(null);
  const active = useRef(false);
  const started = useRef(false);
  const unregister = useRef<(() => void) | undefined>(undefined);
  const cancel = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }, []);
  async function compare(args: unknown) {
    if (!active.current) return;
    cancel();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    let next: LiveResult;
    try {
      const r = await fetch("/api/realtime/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      if (!r.ok) throw new Error();
      next = await r.json();
    } catch {
      next = { error: "I couldn’t check those rates. Please try again." };
    }
    if (controller.signal.aborted || !active.current) return;
    pending.current = null;
    setBusy(false);
    setResult(next);
    return spokenResult(next);
  }
  const {
    status,
    isCapturing,
    isPlaying,
    connect,
    disconnect,
    stopPlayback,
    resumePlayback,
    resumeAudioCapture,
    stopAudioCapture,
    sendTextMessage,
  } = useRealtime({
    model,
    sessionConfig: liveConfig,
    api: { token: "/api/realtime?consent=1" },
    maxEvents: 4,
    onToolCall: async ({ toolCall }) =>
      toolCall.toolName === "compare"
        ? ((await compare(toolCall.args)) ?? {
            error: "Superseded. Wait for the user's next request.",
          })
        : { error: "Unknown tool" },
    onEvent(event) {
      if (!active.current) return;
      if (event.type === "custom" && event.rawType === "toolCallCancellation") cancel();
      if (event.type === "speech-started") {
        cancel();
        setReply("");
      }
      if (event.type === "audio-delta") {
        response.current = event.itemId;
        if (silenced.current === event.itemId) stopPlayback();
      }
      if (event.type === "input-transcription-completed") setQuestion(event.transcript);
      if (event.type === "audio-transcript-delta") {
        const same = caption.current === event.itemId;
        caption.current = event.itemId;
        setReply((previous) => (same ? previous : "") + event.delta);
      }
    },
    onError() {
      fail(
        "Live voice couldn’t connect or was interrupted. Check microphone access and your connection, or use a draft.",
      );
    },
  });
  const stop = useCallback(() => {
    active.current = false;
    unregister.current?.();
    cancel();
    disconnect();
  }, [cancel, disconnect]);
  const fail = useCallback(
    (message: string) => {
      if (!active.current) return;
      stop();
      setError(message);
      setPhase("failed");
    },
    [stop],
  );
  function end() {
    stop();
    onEnd();
  }
  function start() {
    if (active.current) return;
    active.current = true;
    unregister.current = voice?.register(end);
    setPhase("active");
    void connect().catch(() => fail("Connection failed. Try opening live voice again."));
  }
  useEffect(() => {
    if (phase !== "active") return;
    const hide = () => {
      if (document.hidden) fail("Call ended when you left this tab.");
    };
    const leave = () => fail("Call ended.");
    const deadline = Date.now() + callDuration;
    const clock = setInterval(
      () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      1000,
    );
    const timer = setTimeout(
      () => fail("Five minutes are up. Start a new call to continue."),
      callDuration,
    );
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    window.addEventListener("offline", leave);
    hide();
    return () => {
      clearTimeout(timer);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("offline", leave);
      unregister.current?.();
      active.current = false;
      pending.current?.abort();
    };
  }, [phase, fail]);
  useEffect(() => {
    if (phase !== "active" || !active.current) return;
    if (status === "connected" && !started.current) {
      started.current = true;
      void resumeAudioCapture().catch(() =>
        fail("Allow microphone access to talk, or use a draft."),
      );
    } else if (status === "error" || status === "disconnected")
      fail("Call disconnected. Open live voice again to retry.");
  }, [status, phase, fail, resumeAudioCapture]);
  if (phase !== "active")
    return (
      <div className="voice-room text-center">
        <VoiceBloom />
        <h2 className="text-title-2 font-semibold">{error ? "Call ended" : "Talk it through"}</h2>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <>
            <p>
              Speak naturally, interrupt or change the numbers as you go. Check the estimates on
              screen. The AI voice can make mistakes.
            </p>
            <p className="text-ink-muted">
              Starting shares your microphone audio and comparison details with Google Gemini for up
              to five minutes. QuoteDesk won’t save this call. Leave out personal identifiers.
            </p>
            <button type="button" className={primary} onClick={start}>
              Start live call
            </button>
          </>
        )}
        <button type="button" className={button} onClick={end}>
          Back to draft
        </button>
      </div>
    );
  const ready = status === "connected";
  return (
    <div className="mx-auto grid max-w-[30rem] gap-5 pb-6">
      <div className="sticky top-[4.125rem] z-[1] grid gap-2 bg-shell/95 py-2 backdrop-blur">
        <div className="flex items-center justify-center gap-3">
          <div className="w-16 shrink-0 [&_svg]:w-full">
            <VoiceBloom
              phase={
                !ready ? "opening" : isPlaying ? "finishing" : isCapturing ? "listening" : "idle"
              }
            />
          </div>
          <h2 role="status" className="font-semibold">
            {!ready
              ? "Connecting…"
              : busy
                ? "Checking rates…"
                : isPlaying
                  ? "AI speaking"
                  : isCapturing
                    ? "Listening…"
                    : "Microphone off"}
          </h2>
          <span className="text-ink-muted tabular-nums" aria-label="Time left">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() =>
              isCapturing
                ? stopAudioCapture()
                : void resumeAudioCapture().catch(() => fail("Check microphone access."))
            }
          >
            {isCapturing ? "Mute" : "Unmute"}
          </button>
          <button
            type="button"
            className={button}
            disabled={!ready}
            onClick={() => {
              if (isPlaying) {
                silenced.current = response.current;
                stopPlayback();
              } else {
                silenced.current = null;
                void resumePlayback().catch(() => fail("Playback unavailable."));
              }
            }}
          >
            {isPlaying ? "Stop audio" : "Resume audio"}
          </button>
          <button type="button" className={primary} onClick={end}>
            End call
          </button>
        </div>
      </div>
      {!question && !reply && !result && (
        <p className="text-center text-ink-muted">
          Ask about cover or repayments. You can interrupt at any time.
        </p>
      )}
      {question && (
        <p className="max-w-[88%] justify-self-end rounded-3xl bg-inset px-4 py-3">{question}</p>
      )}
      {reply && <p>{reply}</p>}
      {result &&
        ("error" in result ? (
          <p role="alert">{result.error}</p>
        ) : (
          <LiveWidget
            key={result.input.kind}
            result={result}
            adjust={(input) => {
              stopPlayback();
              void compare(input).then((next) => {
                if (next && active.current)
                  sendTextMessage(
                    "I changed the on-screen scenario. Explain this updated comparison briefly. " +
                      JSON.stringify(next),
                  );
              });
            }}
          />
        ))}
    </div>
  );
}
