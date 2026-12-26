"use client";

import { GitBranch } from "@phosphor-icons/react/dist/csr/GitBranch";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useState } from "react";
import { motion } from "motion/react";
import type { UIMessage } from "ai";
import {
  activateDesk,
  rememberPosition,
  tabOnly,
  TAB_ONLY,
  keepTree,
  BRANCHES,
  readBranches,
  switchBranch,
} from "@/lib/branches";
import { type TurnSummary, compareTurnSummaries } from "@/lib/turn-summary";
import { formatZar } from "@/lib/engine/money";
import { userFacingText } from "@/lib/intake";
import { press, spring, SPRING_TACTILE } from "@/lib/motion";
import { useAppReducedMotion } from "./motion/primitives";
import { Select } from "./ui/Select";
import { Disclosure } from "./ui/Accordion";
import { Checkbox } from "./ui/Checkbox";
import { Textarea } from "./ui/Textarea";

const button = "min-h-11 px-2 text-left text-body font-medium text-ink hover:underline";
const field =
  "min-h-11 w-full rounded-input border border-line-strong bg-shell px-2 text-body text-ink";

export function Branches({
  chatId,
  messages,
  summary,
  disabled,
}: {
  chatId: string;
  messages: UIMessage[];
  summary: TurnSummary | null;
  disabled: boolean;
}) {
  const reduce = useAppReducedMotion();
  const [branches, setBranches] = useState(() => readBranches(chatId));
  const [session, setSession] = useState(tabOnly);
  const [name, setName] = useState("");
  const [after, setAfter] = useState("");
  const [error, setError] = useState(() => {
    try {
      return sessionStorage.getItem("truequote.archiveWarning")
        ? "Device save failed. Keep this tab open and retry."
        : "";
    } catch {
      return "";
    }
  });
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const switching = switchingTo !== null;
  const current = branches.find((b) => b.id === chatId)!;
  const choices = messages.flatMap((m, i) => {
    if (m.role !== "assistant") return [];
    const previous = messages[i - 1];
    const text =
      previous?.role === "user"
        ? userFacingText(previous.parts.map((p) => (p.type === "text" ? p.text : "")).join(""))
        : "";
    return [{ id: m.id, text: text.slice(0, 64) }];
  });
  const suggestion = summary
    ? {
        medical: "Medical cover",
        insurance: "Cover",
        credit: "Repayment",
        household: "Household",
        scenario: "Care costs",
      }[summary.category] +
      ", Option " +
      (branches.length + 1)
    : "Branch " + branches.length;
  const selected = choices.find((c) => c.id === after) ?? choices.at(-1);
  const next = messages[messages.findIndex((m) => m.id === selected?.id) + 1];
  const original =
    next?.role === "user"
      ? userFacingText(next.parts.map((p) => (p.type === "text" ? p.text : "")).join(""))
      : "";
  const [revision, revise] = useState<{ id: string; text: string } | null>(null);
  const edited = revision?.id === next?.id ? (revision?.text ?? "") : original;

  function act(target?: string, draft?: string) {
    if (disabled || switching || !selected) return;
    try {
      setError("");
      if (target === chatId) {
        const rows = branches.map((b) => (b.id === chatId ? { ...b, name: name.trim() } : b));
        sessionStorage.setItem(BRANCHES, JSON.stringify(rows));
        if (!session && !keepTree(true))
          setError("Renamed in this tab. Device storage is full or unavailable.");
        setBranches(rows);
        window.dispatchEvent(new Event("truequote:rename"));
        setName("");
        return;
      }
      const nextId = target ?? crypto.randomUUID().replaceAll("-", "");
      setSwitchingTo(nextId);
      rememberPosition(chatId);
      switchBranch(
        chatId,
        nextId,
        summary,
        target ? undefined : { after: selected.id, draft, name: name.trim() || suggestion },
      );
      activateDesk();
    } catch {
      setSwitchingTo(null);
      setError("Could not switch. Check tab storage or try again after a complete reply.");
    }
  }

  return (
    <Disclosure
      label={
        <>
          <GitBranch aria-hidden className="size-5 shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1 truncate">Branches, {current.name}</span>
        </>
      }
      triggerClassName="px-2 py-3 text-body font-medium text-ink"
      className="review-disclosure mb-2 border-b border-line pb-2"
      contentClassName="pb-0"
    >
      <div className="space-y-3 px-2 pb-2 text-body">
        <label className="flex min-h-11 items-center gap-2">
          <Checkbox
            checked={session}
            onCheckedChange={(checked) => {
              try {
                sessionStorage.setItem(TAB_ONLY, checked ? "1" : "0");
                setSession(checked);
                window.dispatchEvent(new Event("truequote:rename"));
              } catch {
                setError("Could not change storage settings.");
              }
            }}
          />
          Keep new branch and scenario changes in this tab only
        </label>
        <fieldset
          disabled={disabled || switching || !selected}
          className="min-w-0 space-y-3 disabled:opacity-60"
        >
          <div className="block">
            <span className="text-ink-muted">Branch from</span>
            <Select
              label="Branch from"
              placeholder="Choose a branch"
              value={selected?.id ?? ""}
              onChange={setAfter}
              options={choices.map((c, i) => ({ value: c.id, label: `${i + 1}, ${c.text}` }))}
            />
          </div>
          <label className="block">
            Branch name
            <input
              className={field}
              value={name}
              maxLength={48}
              placeholder={suggestion}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <motion.button
            type="button"
            whileTap={disabled || switching || reduce ? undefined : press}
            transition={spring.snappy}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-control bg-accent-fill px-3 font-medium text-on-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep"
            onClick={() => act()}
          >
            <GitBranch aria-hidden />
            {switching ? "Opening branch…" : "Create branch"}
          </motion.button>
          {selected && original && (
            <Disclosure
              label="Edit the next question in a branch"
              triggerClassName={button}
              contentClassName="pb-0"
            >
              <p>
                This keeps everything through the selected answer. The next{" "}
                {choices.length - choices.indexOf(selected) - 1} replies stay in the original
                branch.
              </p>
              <label className="block">
                Revised question
                <Textarea
                  className="min-h-24"
                  value={edited}
                  onChange={(e) => revise({ id: next.id, text: e.target.value })}
                />
              </label>
              <button
                className={button}
                type="button"
                disabled={!edited.trim()}
                onClick={() => act(undefined, edited)}
              >
                Branch with this draft
              </button>
            </Disclosure>
          )}
          {name.trim() && (
            <button type="button" className={button} onClick={() => act(chatId)}>
              Rename current
            </button>
          )}
          <div className="grid gap-2 pt-1">
            {branches.map((b) => {
              const info = b.id === chatId ? summary : b.summary;
              const delta = compareTurnSummaries(summary, info);
              const isCurrent = b.id === chatId;
              const isOpening = switchingTo === b.id;
              return (
                <motion.div
                  key={b.id}
                  layout={!reduce}
                  transition={SPRING_TACTILE}
                  className={
                    "relative space-y-1 rounded-2xl border p-3 wrap-anywhere transition-colors duration-micro ease-ui " +
                    (isCurrent ? "border-line-strong bg-inset/75" : "border-line/70 bg-shell")
                  }
                >
                  {isCurrent ? (
                    <p className="flex items-center gap-2 font-medium text-ink">
                      <Check aria-hidden className="shrink-0 text-verify" weight="bold" />
                      <span className="min-w-0 flex-1">{b.name}</span>
                      <span className="text-caption font-normal text-ink-muted">Current</span>
                    </p>
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={disabled || switching || reduce ? undefined : press}
                      transition={spring.snappy}
                      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-1 text-left text-body font-medium text-ink transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      onClick={() => act(b.id)}
                    >
                      <span className="min-w-0 flex-1">
                        {isOpening ? `Opening ${b.name}…` : `Open ${b.name}`}
                      </span>
                      <CaretRight
                        aria-hidden
                        className="size-4 shrink-0 text-ink-muted"
                        weight="bold"
                      />
                    </motion.button>
                  )}
                  {b.parent && (
                    <p className="text-callout text-ink-muted">
                      From {branches.find((x) => x.id === b.parent)?.name}, reply {b.turn}
                    </p>
                  )}
                  {info && (
                    <>
                      <p className="text-catch">{info.cheapest?.finePrintCatch ?? info.basis}</p>
                      <p className="tabular-nums">
                        {info.headlineLabel}, {formatZar(info.headlineZar)} {info.cadence}
                      </p>
                      {delta && (
                        <p className="tabular-nums text-callout text-ink-muted">
                          {formatZar(delta.zar)} {delta.tone === "gain" ? "below" : "above"} current
                        </p>
                      )}
                    </>
                  )}
                </motion.div>
              );
            })}
          </div>
        </fieldset>
        {error && (
          <p role="alert">
            {error}{" "}
            <button
              type="button"
              className={button}
              onClick={() => {
                if (keepTree(true)) {
                  sessionStorage.removeItem("truequote.archiveWarning");
                  setError("");
                }
              }}
            >
              Retry save
            </button>
          </p>
        )}
      </div>
    </Disclosure>
  );
}
