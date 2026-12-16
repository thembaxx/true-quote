"use client";
import type { UIMessage } from "ai";
import { useReading } from "./ReadingPreferences";
import { useMemo } from "react";
import { evidenceFor } from "@/lib/focused-evidence";
import { focusOf } from "@/lib/presentation";
import { replyToOffer } from "@/lib/refine-event";
const commands = [
  ["budget", "Check my budget"],
  ["compare", "Side by side"],
  ["decide", "Help me decide"],
  ["summary", "Give me a summary"],
  ["changes", "Compare my last two answers"],
  ["cheapest", "Show me the cheapest"],
  ["gp", "Can GP visits change the ranking?"],
  ["network", "Is my hospital covered?"],
  ["scenarios"],
  ["costs"],
  ["benefits"],
  ["switching"],
  ["risks"],
  ["inputs"],
];
const tap =
  "block w-full min-h-11 rounded-control px-2 text-left text-body hover:bg-inset active:bg-accent-soft";
export default function ComposerCommands({
  text,
  history,
  halted,
  fill,
}: {
  text: string;
  history: UIMessage[];
  halted?: ReadonlySet<string>;
  fill: (t: string) => void;
}) {
  const rows = useMemo(
    () =>
      history.flatMap((m) => {
        if (m.role !== "assistant" || focusOf(m) || halted?.has(m.id)) return [];
        const info = evidenceFor(m);
        return info?.comparable ? [{ id: m.id, offers: info.offers }] : [];
      }),
    [history, halted],
  );
  const latest = rows.at(-1);
  const match = text.match(/(?:^|\s)@([^@\n]*)$/);
  const q = (match?.[1] ?? text.slice(1)).trim().toLowerCase();
  const options = rows
    .flatMap(({ offers, id }, i) => offers.map((o) => ({ o, id, i })))
    .filter(({ o }) => (o.provider + " " + o.name).toLowerCase().includes(q));
  const { copy, language } = useReading();
  const choices = commands
    .map(([key], i) => [key, copy.commands[i]])
    .filter(
      ([k, v]) =>
        (k + " " + v).toLowerCase().includes(q) &&
        (!["gp", "network", "benefits"].includes(k) || latest?.offers[0].category === "medical") &&
        (!["gp", "compare", "decide"].includes(k) || (latest?.offers.length ?? 0) > 1) &&
        (k !== "switching" || latest?.offers[0].category !== "credit") &&
        (k !== "changes" || rows.length > 1),
    );
  return (
    <div
      className="max-h-[min(16rem,36dvh)] overflow-y-auto overscroll-contain rounded-input border border-line bg-shell p-2"
      role="group"
      aria-label="Follow-up tools"
    >
      <p className="px-2 text-ink-muted">
        {match ? "Reference an offer from this branch" : "Choose a question to edit before sending"}
      </p>
      {match
        ? options.map(({ o, id, i }) => (
            <button
              type="button"
              className={tap}
              key={id + o.productId}
              onClick={() => {
                fill(text.slice(0, text.lastIndexOf("@")).trimEnd());
                replyToOffer(o, "the catch", o.finePrintCatch, id, "catch");
              }}
            >
              #{i + 1} · {o.provider} · {o.name}
            </button>
          ))
        : choices.map(([k, v]) => (
            <button type="button" key={k} className={tap} lang={language} onClick={() => fill(v)}>
              <strong className="text-accent">/{k}</strong> · {v}
            </button>
          ))}
      {!(match ? options : choices).length && (
        <p className="p-2">No matches. Try a shorter search or type a question.</p>
      )}
      <button
        type="button"
        className={tap + " text-accent"}
        onClick={() => fill(match ? text.slice(0, text.lastIndexOf("@")) : "")}
      >
        Dismiss
      </button>
    </div>
  );
}
