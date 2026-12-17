"use client";
import { useMemo, useState } from "react";
import { PencilSimple, ArrowUpLeft, Lightning } from "@phosphor-icons/react";
import { draftFields, applyDraftField, draftHint } from "@/lib/draft-fields";
import { draftPreview } from "@/lib/feedforward";
import { formatZar } from "@/lib/engine/money";
const tap =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2 text-body font-medium text-accent hover:bg-accent-soft active:bg-accent-soft";
export function DraftControls({
  text,
  profile,
  followUp,
  medicalPlans,
  fill,
}: {
  text: string;
  profile?: import("@/lib/profile").Profile;
  followUp: boolean;
  medicalPlans?: number;
  fill: (v: string) => void;
}) {
  const [index, select] = useState(-1);
  const [typed, set] = useState("");
  const fields = draftFields(text);
  const [original, start] = useState("");
  const field = original === text ? fields[index] : undefined;
  const changes = fields
    .filter((f) => f.unit === "child" || f.unit === "adult")
    .flatMap((f) => {
      const previous = f.unit === "adult" ? profile?.adults : profile?.children;
      if (
        previous === undefined ||
        previous === f.amount ||
        previous === (f.unit === "adult" ? 1 : 0) ||
        fields.filter((v) => v.unit === f.unit).length !== 1
      )
        return [];
      const restore = applyDraftField(text, f, String(previous));
      return restore ? [{ restore, label: f.label, previous, next: f.amount }] : [];
    });
  const conflict = ["child", "adult"].some(
    (unit) => new Set(fields.filter((f) => f.unit === unit).map((f) => f.amount)).size > 1,
  );
  const hint = draftHint(text, followUp, medicalPlans);
  const [hidden, hide] = useState(false);
  // The feedforward preview: the deterministic run this draft will trigger,
  // read from the same fail-closed parser the fast path uses on submit. It
  // exists only when a deterministic run exists, so it never promises a
  // figure the engine did not read from these words.
  const preview = useMemo(() => draftPreview(text), [text]);
  if (hidden || (!fields.length && !hint && !preview)) return null;
  const next = field ? applyDraftField(text, field, typed) : null;
  function step(delta: number) {
    if (!field) return null;
    const amount = Number(typed) + delta;
    return (
      <button
        type="button"
        className={tap + " min-w-11 justify-center disabled:opacity-60"}
        aria-label={(delta < 0 ? "Decrease " : "Increase ") + field.label.toLowerCase()}
        disabled={!/^\d+$/.test(typed) || amount < field.min || amount > field.max}
        onClick={() => set(String(amount))}
      >
        {delta < 0 ? "−" : "+"}
      </button>
    );
  }
  function close(value: string) {
    select(-1);
    fill(value);
  }
  return (
    <div className="draft-controls min-w-0 text-body" aria-label="Draft details" role="group">
      {conflict && (
        <p className="text-catch">
          Different household counts appear here. Check the details or describe the alternatives
          separately.
        </p>
      )}
      {!field &&
        changes.map((c) => (
          <div key={c.label} className="flex flex-wrap items-center gap-x-2">
            <span>
              {c.label} · {c.previous} in your profile, {c.next} in this draft
            </span>
            <button className={tap} type="button" onClick={() => fill(c.restore)}>
              Use profile value
            </button>
          </div>
        ))}
      {field ? (
        <div
          className="rounded-input bg-inset px-2 py-1"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close(text);
            }
          }}
        >
          <div className="flex flex-wrap items-center gap-1">
            <label className="flex min-w-32 flex-1 items-center gap-2">
              {field.label}
              {field.money ? " (R)" : ""}
              <input
                autoFocus
                aria-invalid={next === null}
                className="min-h-11 w-0 flex-1 rounded-input border border-line-strong bg-shell px-2 tabular-nums"
                value={typed}
                inputMode={field.money ? "decimal" : "numeric"}
                onFocus={(e) => e.target.select()}
                onChange={(e) => set(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (next) close(next);
                  }
                }}
              />
            </label>
            <button
              type="button"
              className={tap + " disabled:opacity-60"}
              disabled={!next}
              onClick={() => next && close(next)}
            >
              Apply
            </button>
            <button type="button" className={tap} onClick={() => close(text)}>
              Cancel
            </button>
          </div>
          {!field.money && (
            <div className="flex items-center gap-2">
              {step(-1)}
              <input
                className="block min-h-11 min-w-0 flex-1 accent-accent"
                type="range"
                min={field.min}
                max={field.max}
                aria-label={
                  "Adjust " +
                  field.label.toLowerCase() +
                  " in " +
                  (field.unit === "child" ? "children" : field.unit + "s")
                }
                value={Number(typed) || field.min}
                onChange={(e) => set(e.target.value)}
              />
              {step(1)}
            </div>
          )}
          {!next && (
            <p role="status" className="text-catch">
              Enter {field.money ? "an amount" : "a whole number"} from {field.min} to {field.max}.
            </p>
          )}
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-1">
          {preview && (
            <div
              className="flex min-w-0 flex-wrap items-center gap-1 rounded-input bg-inset px-2 py-1"
              role="status"
              aria-label="What this draft will price"
            >
              <span className="inline-flex items-center gap-1 text-caption font-semibold text-ink-muted">
                <Lightning aria-hidden className="size-3.5" />
                Will price
              </span>
              <span className="text-caption font-medium text-ink">{preview.product}</span>
              {preview.chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className={tap + " text-caption"}
                  aria-label={`${chip.label}. Edit in the draft`}
                  onClick={() => {
                    if (chip.amount === undefined) return;
                    // Match the value and the unit: an amount chip must not
                    // open the editor for a people or term count of the same
                    // number, and vice versa.
                    const money = chip.key.endsWith("Zar");
                    const index = fields.findIndex(
                      (f) => f.amount === chip.amount && (money ? f.unit === "R" : f.unit !== "R"),
                    );
                    if (index === -1) return;
                    start(text);
                    select(index);
                    set(String(chip.amount));
                  }}
                >
                  · {chip.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex min-w-0 items-center">
            <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {hint && (
                <button type="button" className={tap} onClick={() => fill(hint)}>
                  <ArrowUpLeft aria-hidden />
                  {hint}
                </button>
              )}
              {fields.map((f, i) => (
                <button
                  key={f.start}
                  type="button"
                  className={tap}
                  onClick={() => {
                    start(text);
                    select(i);
                    set(String(f.amount));
                  }}
                >
                  <PencilSimple aria-hidden />
                  {f.money ? formatZar(f.amount) : text.slice(f.start, f.end)}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={tap}
              onClick={() => {
                hide(true);
                fill(text);
              }}
            >
              Hide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
