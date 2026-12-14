"use client";
import { useState } from "react";
import type { UIMessage } from "ai";
import { BRANCHES, readBranches, switchBranch } from "@/lib/branches";
import { type TurnSummary, compareTurnSummaries } from "@/lib/turn-summary";
import { formatZar } from "@/lib/engine/money";
import { userFacingText } from "@/lib/intake";

const button = "min-h-11 px-2 text-left text-body font-medium text-accent hover:underline";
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
  const [branches, setBranches] = useState(() => readBranches(chatId));
  const [name, setName] = useState("");
  const [after, setAfter] = useState("");
  const [error, setError] = useState("");
  const [switching, setSwitching] = useState(false);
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
  const selected = choices.find((c) => c.id === after) ?? choices.at(-1);
  function act(target?: string) {
    if (disabled || switching || !selected) return;
    try {
      setError("");
      if (target === chatId) {
        const rows = branches.map((b) => (b.id === chatId ? { ...b, name: name.trim() } : b));
        sessionStorage.setItem(BRANCHES, JSON.stringify(rows));
        setBranches(rows);
        setName("");
        return;
      }
      switchBranch(
        chatId,
        target ?? crypto.randomUUID().replaceAll("-", ""),
        summary,
        target
          ? undefined
          : { after: selected.id, name: name.trim() || "Branch " + branches.length },
      );
      setSwitching(true);
      window.location.reload();
    } catch {
      setError("Could not switch. Check tab storage or try again after a complete reply.");
    }
  }
  return (
    <details className="mb-2 border-b border-line pb-2">
      <summary className="min-h-11 cursor-pointer px-2 py-3 text-body font-medium text-ink wrap-anywhere">
        Branches · {current.name}
      </summary>
      <div className="space-y-2 px-2 text-body">
        <p>
          Try a different follow-up from any answer. Branches stay in this tab until you start over.
        </p>
        <fieldset
          disabled={disabled || switching || !selected}
          className="min-w-0 space-y-2 disabled:opacity-60"
        >
          <label className="block">
            Branch from
            <select
              className={field}
              value={selected?.id ?? ""}
              onChange={(e) => setAfter(e.target.value)}
            >
              {choices.map((c, i) => (
                <option key={c.id} value={c.id}>
                  {i + 1} · {c.text}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Branch name
            <input
              className={field}
              value={name}
              maxLength={48}
              placeholder={"Branch " + branches.length}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button type="button" className={button} onClick={() => act()}>
            Create branch
          </button>
          {name.trim() && (
            <button type="button" className={button} onClick={() => act(chatId)}>
              Rename current
            </button>
          )}
          {branches.map((b) => {
            const info = b.id === chatId ? summary : b.summary;
            const delta = compareTurnSummaries(summary, info);
            return (
              <div key={b.id} className="border-t border-line py-1 wrap-anywhere">
                {b.id === chatId ? (
                  <p className="font-medium">{b.name} · Current</p>
                ) : (
                  <button type="button" className={button} onClick={() => act(b.id)}>
                    Open {b.name}
                  </button>
                )}
                {b.parent && (
                  <p className="text-callout text-ink-muted">
                    From {branches.find((x) => x.id === b.parent)?.name} · reply {b.turn}
                  </p>
                )}
                {info && (
                  <>
                    <p className="text-catch">{info.cheapest?.finePrintCatch ?? info.basis}</p>
                    <p>
                      {info.headlineLabel} · {formatZar(info.headlineZar)} {info.cadence}
                    </p>
                    {delta && (
                      <p>
                        {formatZar(delta.zar)} {delta.tone === "gain" ? "below" : "above"} current
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </div>
    </details>
  );
}
