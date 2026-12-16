"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { UIMessage } from "ai";
import { ArrowUpRight, Plus } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";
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
      <summary className="min-h-11 cursor-pointer px-2 py-2 text-body font-medium text-accent">
        Manage live review
      </summary>
      {show && <HostRoom quotes={[]} />}
    </details>
  ) : null;
}
import { Branches } from "./Branches";
import type { SummaryCategory, TurnSummary } from "@/lib/turn-summary";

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
  rail = false,
  chatId,
  summary = null,
  disabled = false,
}: {
  messages: UIMessage[];
  category?: SummaryCategory;
  rail?: boolean;
  chatId?: string | null;
  summary?: TurnSummary | null;
  disabled?: boolean;
}) {
  const turns = messages.filter((m) => m.role === "user");
  const [query, search] = useState("");
  const [hits, find] = useState<Record<string, { id: string; snippet: string }>>({});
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
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const action =
    "flex min-h-11 w-full items-center gap-2 rounded-input px-2 py-2 text-left text-callout text-ink transition-colors duration-micro ease-strong-out active:bg-accent-soft [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent";
  return (
    <div
      ref={ref}
      className={
        rail
          ? "fixed top-28 left-5 z-10 hidden max-h-[calc(100dvh-19rem)] w-[min(15rem,calc(50vw-34rem))] overflow-y-auto overscroll-contain min-[1440px]:block"
          : "relative shrink-0 min-[1440px]:hidden"
      }
    >
      {!rail && (
        <button
          type="button"
          ref={trigger}
          className="grid size-11 place-items-center rounded-full border border-line bg-shell text-ink shadow-rest transition-[background-color,border-color] duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label="Conversation tools"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <Plus
            aria-hidden
            className={
              "size-5 motion-safe:transition-transform duration-micro ease-strong-out " +
              (open ? "rotate-45" : "")
            }
          />
        </button>
      )}
      {(rail || open) && (
        <motion.nav
          aria-label="Conversation tools"
          id={id}
          initial={rail ? false : { opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={spring.gentle}
          style={rail ? undefined : { transformOrigin: "bottom left" }}
          className={
            rail
              ? "py-1"
              : "absolute bottom-full left-0 z-30 mb-2 max-h-[min(54dvh,28rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-card border border-line bg-shell p-3 shadow-overlay"
          }
        >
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
          <input
            type="search"
            aria-label="Search this conversation"
            placeholder="Find a question or amount"
            className="w-full min-h-11 rounded-input border border-line-strong bg-shell px-2 text-body"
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
                  setOpen(false);
                  const target = document.getElementById(
                    hits[turn.id]?.id ?? "question-" + turn.id,
                  );
                  if (target) {
                    target.dataset.located = "true";
                    setTimeout(() => delete target.dataset.located, 1600);
                  }
                  target?.focus({ preventScroll: true });
                  target?.scrollIntoView({
                    block: "start",
                    behavior:
                      e.detail && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
                        ? "smooth"
                        : "instant",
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
                onClick={() => {
                  setOpen(false);
                  dispatchFillIntent(q, true);
                }}
              >
                <span className="flex-1">{q}</span>
                <ArrowUpRight aria-hidden className="size-4 text-accent" />
              </button>
            ))}
          </div>
        </motion.nav>
      )}
    </div>
  );
}
