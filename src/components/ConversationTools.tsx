"use client";

import { useEffect, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { dispatchFillIntent } from "@/lib/refine-event";
import { userFacingText } from "@/lib/intake";
import dynamic from "next/dynamic";
const HostRoom = dynamic(() => import("./LivePartner").then((m) => m.HostRoom));
function ManageRoom() {
  const [show, setShow] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        setActive(Boolean(sessionStorage.getItem("truequote.room.active")));
      } catch {
        /* No saved invite. */
      }
    }
    sync();
    window.addEventListener("truequote.room.active", sync);
    return () => window.removeEventListener("truequote.room.active", sync);
  }, []);
  return active ? (
    <details className="review-disclosure" onToggle={(e) => setShow(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer px-2 py-2 text-body font-medium text-ink">
        Manage live review
      </summary>
      {show && <HostRoom quotes={[]} />}
    </details>
  ) : null;
}
import { Branches } from "./Branches";
import type { SummaryCategory, TurnSummary } from "@/lib/turn-summary";
import { Input } from "./ui/Input";

const questions: Record<SummaryCategory, string[]> = {
  medical: ["Which co-payments should I plan for?", "Which plans restrict my choice of hospital?"],
  insurance: ["How do the excesses differ?", "What’s excluded from this cover?"],
  credit: ["How much goes towards fees?", "Show me how the monthly cost is calculated."],
  household: ["How much of my budget is left?", "Which expenses make up the total?"],
  scenario: ["What would I pay out of pocket?", "Which assumptions affect this estimate?"],
};

export function ConversationTools({
  messages,
  category,
  afterClose,
  chatId,
  summary = null,
  disabled = false,
}: {
  messages: UIMessage[];
  category?: SummaryCategory;
  afterClose: (action: () => void) => void;
  chatId?: string | null;
  summary?: TurnSummary | null;
  disabled?: boolean;
}) {
  const turns = messages.filter((m) => m.role === "user");
  const [query, search] = useState("");
  const [hits, find] = useState<Record<string, { id: string; snippet: string }>>({});
  const locatedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locatedElRef = useRef<HTMLElement | null>(null);
  useEffect(
    () => () => {
      if (locatedTimerRef.current) clearTimeout(locatedTimerRef.current);
      if (locatedElRef.current) delete locatedElRef.current.dataset.located;
    },
    [],
  );
  function lookup(text: string) {
    search(text);
    const q = text.trim().toLowerCase().replace(/\s+/g, " ");
    const results: typeof hits = {};
    if (q) {
      let parent = "";
      for (const message of messages) {
        if (message.role === "user") parent = message.id;
        if (!parent || results[parent] || message.role === "system") continue;
        const id = (message.role === "user" ? "question-" : "answer-") + message.id;
        const content = document.getElementById(id)?.innerText.replace(/\s+/g, " ") ?? "";
        const index = content.toLowerCase().indexOf(q);
        if (index >= 0)
          results[parent] = {
            id,
            snippet: content.slice(Math.max(0, index - 28), index + q.length + 60),
          };
      }
    }
    find(results);
  }
  const action =
    "flex min-h-11 w-full items-center gap-2 rounded-input px-2 py-2 text-left text-callout text-ink transition-colors duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent";
  return (
    <nav aria-label="Conversation tools" className="pb-3">
      <ManageRoom />
      {chatId && (
        <Branches
          key={chatId}
          chatId={chatId}
          messages={messages}
          summary={summary}
          disabled={disabled}
        />
      )}
      <p className="px-2 py-2 text-footnote font-medium text-ink-muted">In this conversation</p>
      <Input
        type="search"
        aria-label="Search this conversation"
        placeholder="Search this conversation"
        value={query}
        onChange={(e) => lookup(e.target.value)}
      />
      {query.trim() && (
        <p role="status" className="px-2 py-2 text-body">
          {Object.keys(hits).length || "No"} matching{" "}
          {Object.keys(hits).length === 1 ? "turn" : "turns"}
        </p>
      )}
      {turns.map((turn, i) => {
        if (query.trim() && !hits[turn.id]) return null;
        const title = userFacingText(
          turn.parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
        );
        return (
          <button
            key={turn.id}
            type="button"
            className={action}
            onClick={(e) => {
              const smooth =
                e.detail > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              afterClose(() => {
                const target = document.getElementById(hits[turn.id]?.id ?? "question-" + turn.id);
                if (target) {
                  if (locatedTimerRef.current) clearTimeout(locatedTimerRef.current);
                  if (locatedElRef.current && locatedElRef.current !== target) {
                    delete locatedElRef.current.dataset.located;
                  }
                  locatedElRef.current = target;
                  target.dataset.located = "true";
                  locatedTimerRef.current = setTimeout(() => {
                    delete target.dataset.located;
                    if (locatedElRef.current === target) locatedElRef.current = null;
                    locatedTimerRef.current = null;
                  }, 1600);
                }
                target?.focus({ preventScroll: true });
                target?.scrollIntoView({
                  block: "start",
                  behavior: smooth ? "smooth" : "instant",
                });
              });
            }}
          >
            <span className="self-start text-ink-muted tabular-nums">{i + 1}</span>
            <span className="line-clamp-2 wrap-anywhere">
              {hits[turn.id]?.snippet || title || "Your details"}
            </span>
          </button>
        );
      })}
      <div className="mt-3 border-t border-line pt-3">
        <p className="px-2 py-2 text-footnote font-medium text-ink-muted">Add to your draft</p>
        {(category
          ? questions[category]
          : ["Explain that in simpler terms.", "What details do you still need?"]
        ).map((q) => (
          <button
            type="button"
            key={q}
            className={action}
            onClick={() => afterClose(() => dispatchFillIntent(q, true))}
          >
            <span className="flex-1">{q}</span>
            <ArrowUpRight aria-hidden className="size-4 text-ink-muted" />
          </button>
        ))}
      </div>
    </nav>
  );
}
