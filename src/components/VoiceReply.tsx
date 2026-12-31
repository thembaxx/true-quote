"use client";
import { useEffect, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { Waveform } from "@phosphor-icons/react/dist/csr/Waveform";
import { voiceNote, VoiceThread, requestComparison, type Comparison } from "@/lib/voice-thread";
import { LiveWidget } from "./LiveWidget";

export default function VoiceReply({
  message,
  previous,
  latest,
  onAppend,
  busy,
}: {
  message: UIMessage;
  previous?: Comparison;
  latest?: Comparison;
  onAppend: (turns: UIMessage[]) => void;
  busy: boolean;
}) {
  const note = voiceNote(message);
  const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
  const [status, setStatus] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), [busy, onAppend]);
  async function adjust(input: Comparison["input"]) {
    if (busy) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setStatus("Checking rates…");
    const result = await requestComparison(input, request.signal);
    if (pending.current !== request) return;
    pending.current = null;
    if (request.signal.aborted) {
      setStatus("");
      return;
    }
    if ("error" in result) {
      setStatus(result.error);
      return;
    }
    const thread = new VoiceThread();
    thread.record(result, true);
    setStatus("");
    onAppend(thread.messages());
  }
  return (
    <div className="grid min-w-0 gap-4 text-body" data-surface="reply" data-voice-reply="">
      <div className="flex items-center gap-2 text-ink-muted">
        <Waveform aria-hidden weight="bold" />
        {note?.interrupted ? "Voice, interrupted" : "Voice"}
      </div>
      {text && text !== note?.comparison?.title && (
        <p className="wrap-anywhere whitespace-pre-line">{text}</p>
      )}
      {note?.comparison && (
        <div className="min-w-0" aria-busy={busy || undefined}>
          <LiveWidget
            result={note.comparison}
            adjust={adjust}
            previous={previous}
            latest={latest}
          />
        </div>
      )}
      {status && <p role="status">{status}</p>}
    </div>
  );
}
