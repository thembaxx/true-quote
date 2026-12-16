"use client";
import { useState, useEffect, useRef } from "react";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar } from "@/lib/engine/money";
import { sharedMetrics, metricValue } from "@/lib/decision-lab";
import { Sheet } from "./ui/Sheet";
import { RateCardNote } from "./RateCardNote";
import { downloadText } from "@/lib/desk-export";
import { dispatchFillIntent } from "@/lib/refine-event";
const action = "min-h-11 px-2 text-left font-medium text-accent";
export default function ReadingRoom({
  offers,
  inputs,
  caveats,
  close,
}: {
  offers: InlineOffer[];
  inputs: string[];
  caveats: string[];
  close: () => void;
}) {
  const [metric, choose] = useState("monthlyZar");
  const [speaking, set] = useState(false);
  const [status, say] = useState("");
  const active = useRef(false);
  const metrics = sharedMetrics(offers);
  const label = metrics.find((m) => m.key === metric)?.label ?? "Monthly payment";
  const statements = offers.map((o) => [
    o.provider + " · " + o.name,
    o.finePrintCatch,
    label + " · " + formatZar(metricValue(o, metric) ?? o.monthlyZar),
  ]);
  const text = [
    "QuoteDesk. Indicative comparison.",
    ...statements.flat(),
    ...caveats,
    "Confirm the restrictions before choosing.",
  ].join("\n");
  useEffect(
    () => () => {
      if (active.current) window.speechSynthesis?.cancel();
    },
    [],
  );
  function speak() {
    const synth = window.speechSynthesis;
    if (active.current) {
      active.current = false;
      synth.cancel();
      set(false);
      return;
    }
    const voice = synth?.getVoices().find((v) => v.localService && /^en[-_]/i.test(v.lang));
    if (!voice) {
      say("No local English voice available. Try again after installing a device voice.");
      return;
    }
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.onend = () => {
      active.current = false;
      set(false);
    };
    speech.onerror = () => {
      if (active.current) say("Playback stopped. You can download the text instead.");
      active.current = false;
      set(false);
    };
    active.current = true;
    set(true);
    say("");
    synth.speak(speech);
  }
  return (
    <Sheet title="Reading mode" open onClose={close}>
      <article className="mx-auto max-w-prose space-y-5 text-body leading-loose text-ink wrap-anywhere">
        <div className="flex flex-wrap gap-x-3">
          <button type="button" className={action} onClick={speak}>
            {speaking ? "Stop reading" : "Read aloud on device"}
          </button>
          <button
            type="button"
            className={action}
            onClick={() => downloadText("offer-summary.txt", "text/plain", text)}
          >
            Download text
          </button>
        </div>
        <p role="status">{status}</p>
        {metrics.length > 1 && (
          <label className="block">
            Compare by
            <select
              disabled={speaking}
              className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
              value={metric}
              onChange={(e) => choose(e.target.value)}
            >
              {metrics.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <p>Indicative amounts. Confirm terms with each provider before deciding.</p>
        {statements.map(([title, catchText, amount], i) => (
          <section key={offers[i].productId} className="border-t border-line pt-4">
            <h3 className="font-semibold">{title}</h3>
            <p className="text-catch">{catchText}</p>
            <strong className="text-title-3 tabular-nums">{amount}</strong>
            <RateCardNote productId={offers[i].productId} />
          </section>
        ))}
        {caveats.map((v, i) => (
          <p key={i}>{v}</p>
        ))}
        <details>
          <summary className={action}>Inputs used</summary>
          {inputs.join(" · ") || "Review the original question for details."}
        </details>
        <button
          className={action}
          type="button"
          onClick={() => {
            close();
            requestAnimationFrame(() => dispatchFillIntent("What could go wrong?", true));
          }}
        >
          Ask about restrictions
        </button>
      </article>
    </Sheet>
  );
}
