"use client";
import { calendarFile } from "@/lib/partner";
import { csvReport, downloadText, reminderStatus } from "@/lib/desk-export";
import { useState } from "react";
import type { InlineOffer } from "@/lib/inline-result";
import { chargesFor, compareDecision, reportLines, decisionPDF } from "@/lib/decision-report";
import { rateCardFor, formatEffectiveDate } from "./RateCardNote";
import { indicativeDatasetIsCurrent, publishedRateCardIsCurrent } from "@/lib/data/rate-card";
import { keepTree, tabOnly } from "@/lib/branches";
import { keepMoneyTogether } from "@/lib/keep-money";
import { formatZar } from "@/lib/engine/money";
import { PlanPicker } from "./PlanPicker";
import { Button } from "./ui/Button";
import { Select } from "./ui/Select";
import { Checkbox } from "./ui/Checkbox";
import { Textarea } from "./ui/Textarea";
const button =
  "min-h-11 text-left font-medium text-ink hover:underline disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";
const input =
  "block w-full min-h-11 rounded-input border border-line-strong bg-shell px-3 text-body";
type Decision = {
  choice?: string;
  reason?: string;
  unknown?: string;
  review?: string;
  savedAt?: string;
  pair: string[];
  field: string;
  notes: Record<string, string>;
};
function initial(key: string, offers: InlineOffer[]): Decision {
  try {
    const d = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      d &&
      Array.isArray(d.pair) &&
      d.pair.length === 2 &&
      d.pair.every((id: string) => offers.some((o) => o.productId === id)) &&
      [d.choice, d.reason, d.unknown, d.review, d.savedAt].every(
        (v) => v === undefined || typeof v === "string",
      ) &&
      typeof d.field === "string" &&
      d.notes &&
      Object.values(d.notes).every((v) => typeof v === "string") &&
      compareDecision(
        d.pair.map((id: string) => offers.find((o) => o.productId === id)!),
        d.field,
      )
    )
      return d;
  } catch {
    /* Start from the verified pair if storage is unavailable. */
  }
  return { pair: offers.slice(0, 2).map((o) => o.productId), field: "monthlyZar", notes: {} };
}
function source(o: InlineOffer) {
  const s = rateCardFor(o.productId);
  return s
    ? {
        publisher: s.publisher,
        date: formatEffectiveDate(s.meta.effectiveFrom),
        published: s.published,
        current: s.published
          ? publishedRateCardIsCurrent(s.meta)
          : indicativeDatasetIsCurrent(s.meta),
      }
    : null;
}
export function DecisionReview({
  offers,
  storageKey,
  inputs,
}: {
  offers: InlineOffer[];
  storageKey: string;
  inputs: string[];
}) {
  const [today] = useState(() => new Date());
  const [state, set] = useState(() => initial(storageKey, offers));
  const [recover, offerRecovery] = useState(false);
  const [notice, say] = useState("");
  const [include, consent] = useState(false);
  const [preview, show] = useState(false);
  const [busy, wait] = useState(false);
  const [undo, restore] = useState<{ id: string; note: string } | null>(null);
  const pair = state.pair.map((id) => offers.find((o) => o.productId === id)!);
  const result = compareDecision(pair, state.field);
  if (!result) return <p>Choose two offers from the same comparison.</p>;
  const lines = reportLines(pair, state.field, pair.map(source), include ? inputs : []);
  function change(d: Decision) {
    if (d.pair !== state.pair) consent(false);
    offerRecovery(false);
    set(d);
    show(false);
    say("Changes are unsaved.");
    restore(null);
  }
  function save(d: Decision) {
    try {
      const record = { ...d, savedAt: new Date().toISOString().slice(0, 10) };
      sessionStorage.setItem(storageKey, JSON.stringify(record));
      set(record);
      const local = tabOnly();
      const saved = !local && keepTree(true);
      offerRecovery(!local && !saved);
      say(
        local
          ? "Decision saved in this tab."
          : saved
            ? "Decision saved on this device."
            : sessionStorage.getItem("truequote.archiveWarning")
              ? "Another tab changed this comparison. Your edits are safe in this tab. Open the saved version separately to compare."
              : "Saved in this tab only. Check device storage and retry.",
      );
    } catch {
      say("Could not save. Keep this page open and retry.");
    }
  }
  async function exportReport(mode: "pdf" | "copy" | "share" | "csv" | "text") {
    if (!lines || busy || pair.some((o) => !source(o)?.current)) {
      say("Check current sources before sharing.");
      return;
    }
    wait(true);
    say("");
    try {
      if (mode === "csv" || mode === "text") {
        const content =
          mode === "csv"
            ? csvReport(pair, pair.map(source), include ? inputs : [])
            : lines.join("\n");
        if (!content) throw Error();
        downloadText(
          "quotedesk-comparison." + (mode === "csv" ? "csv" : "txt"),
          mode === "csv" ? "text/csv" : "text/plain",
          content,
        );
        say("Report prepared. Check your downloads.");
      } else if (mode === "pdf") {
        const doc = await decisionPDF(lines);
        await doc.save("quotedesk-comparison.pdf", { returnPromise: true });
        say("PDF prepared. Check your downloads.");
      } else if (mode === "copy") {
        await navigator.clipboard.writeText(lines.join("\n"));
        say("Report copied.");
      } else {
        await navigator.share({ text: lines.join("\n") });
        say("Share sheet closed.");
      }
    } catch (e) {
      say(
        e instanceof Error && e.name === "AbortError"
          ? "Sharing cancelled."
          : "Export unavailable. Select and copy the preview below.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="space-y-4 py-2">
      <p className="text-ink-muted">
        Your notes stay private and are excluded from reports and partner reviews.
      </p>
      <section className="space-y-3">
        <h3 className="font-semibold">Compare two offers</h3>
        <div className="block">
          <span className="text-ink-muted">Compare by</span>
          <Select
            label="Compare by"
            value={state.field}
            onChange={(value) => change({ ...state, field: value })}
            options={[
              { value: "monthlyZar", label: "Monthly cost" },
              { value: "catch", label: "Restrictions" },
              ...chargesFor(pair).map((c) => ({ value: c.key, label: c.label })),
            ]}
          />
        </div>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {pair.map((o, i) => (
            <div key={o.productId} className="min-w-0 space-y-2">
              <PlanPicker
                label={"Offer " + (i + 1)}
                offers={offers}
                selected={o}
                exclude={pair[1 - i].productId}
                choose={(id) => {
                  const next = state.pair.map((k, j) => (i === j ? id : k));
                  change({
                    ...state,
                    pair: next,
                    choice: "",
                    field: compareDecision(
                      next.map((k) => offers.find((o) => o.productId === k)!),
                      state.field,
                    )
                      ? state.field
                      : "monthlyZar",
                  });
                }}
              />
              <p className="rounded-input bg-inset px-3 py-2 text-callout font-medium text-ink">
                {keepMoneyTogether(o.finePrintCatch)}
              </p>
              {result.values.length > 0 && (
                <p className="font-semibold tabular-nums">
                  {result.label}, {formatZar(result.values[i])}
                </p>
              )}
              {state.field !== "monthlyZar" && <p>{formatZar(o.monthlyZar)} a month</p>}
              <details>
                <summary className={button}>
                  Private note, {o.name}
                  {state.notes[o.productId] ? " (1)" : ""}
                </summary>
                <label className="block">
                  Note for {o.name}
                  <Textarea
                    maxLength={600}
                    className="min-h-24"
                    value={state.notes[o.productId] ?? ""}
                    onChange={(e) =>
                      change({ ...state, notes: { ...state.notes, [o.productId]: e.target.value } })
                    }
                  />
                </label>
                {state.notes[o.productId] && (
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      const notes = { ...state.notes };
                      delete notes[o.productId];
                      set({ ...state, notes });
                      restore({ id: o.productId, note: state.notes[o.productId] });
                      say("Note removed. Save the decision to keep this change.");
                    }}
                  >
                    Remove note
                  </button>
                )}
              </details>
            </div>
          ))}
        </div>
        <p className="border-t border-line pt-3 font-semibold">{result.difference}</p>
      </section>
      <section className="space-y-2 border-t border-line pt-3">
        <h3 className="font-semibold">Which offer fits you better?</h3>
        <p className="text-ink-muted">
          You can leave this as “Still deciding.” This preference is saved with your decision and
          does not contact a provider.
        </p>
        <Select
          label="Preferred offer"
          value={state.choice ?? ""}
          onChange={(value) => change({ ...state, choice: value })}
          options={[
            { value: "", label: "Still deciding" },
            ...pair.map((o) => ({
              value: o.productId,
              label: `${o.provider}, ${o.name}`,
            })),
          ]}
        />
      </section>
      <details className="space-y-3">
        <summary className={button}>
          Decision journal{state.savedAt ? ", " + state.savedAt : ""}
        </summary>
        <p>These entries stay private with your saved decision. Save after editing to keep them.</p>
        <label className="block">
          Why I prefer it over the alternative
          <Textarea
            className="min-h-20"
            value={state.reason ?? ""}
            maxLength={600}
            onChange={(e) => change({ ...state, reason: e.target.value })}
          />
        </label>
        <label className="block">
          What I still need to confirm
          <Textarea
            className="min-h-20"
            value={state.unknown ?? ""}
            maxLength={600}
            onChange={(e) => change({ ...state, unknown: e.target.value })}
          />
        </label>
        <label className="block">
          Review or renewal date
          <input
            className={input}
            type="date"
            value={state.review ?? ""}
            onChange={(e) => change({ ...state, review: e.target.value })}
          />
        </label>
        {state.review && (
          <>
            <p>
              {reminderStatus(state.review, today)}. Recheck prices, exclusions and household
              details. Import the calendar file for a reminder.
            </p>
            <button
              type="button"
              className={button}
              onClick={() => {
                try {
                  downloadText(
                    "quotedesk-review.ics",
                    "text/calendar",
                    calendarFile(state.review!, new Date(), crypto.randomUUID()),
                  );
                } catch {
                  say("Choose a valid review date.");
                }
              }}
            >
              Download calendar reminder
            </button>
          </>
        )}
      </details>
      <p>
        {tabOnly()
          ? "Save the comparison and notes in this tab only."
          : "Saving keeps the conversation, selected pair and notes on this device. Delete the saved copy from the start screen."}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          variant="brand"
          fullWidth
          className="sm:w-auto h-12 rounded-full"
          onClick={() => {
            save(state);
            restore(null);
          }}
        >
          Save decision
        </Button>
        {undo && (
          <button
            type="button"
            className={button}
            onClick={() => change({ ...state, notes: { ...state.notes, [undo.id]: undo.note } })}
          >
            Undo removal
          </button>
        )}
        {lines ? (
          <button
            type="button"
            className={button}
            aria-expanded={preview}
            onClick={() => show(!preview)}
          >
            {preview ? "Close preview" : "Preview report"}
          </button>
        ) : (
          <p className="text-catch">
            Source missing or out of date. Refresh the comparison before exporting.
          </p>
        )}
      </div>
      {preview && lines && (
        <div className="space-y-3">
          <label className="flex min-h-11 items-center gap-2">
            <Checkbox checked={include} onCheckedChange={consent} />
            Include comparison inputs in the report
          </label>
          <label className="block">
            Report preview
            <Textarea
              className="min-h-64"
              readOnly
              value={lines.join("\n")}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <div className="flex flex-wrap gap-x-5">
            {(["pdf", "csv", "text", "copy", "share"] as const).map((mode) =>
              mode === "share" && !navigator.share ? null : (
                <button
                  key={mode}
                  type="button"
                  className={button}
                  aria-disabled={busy || undefined}
                  aria-busy={busy || undefined}
                  onClick={() => {
                    if (!busy) void exportReport(mode);
                  }}
                >
                  {
                    {
                      pdf: "Download PDF",
                      csv: "Download CSV",
                      text: "Download text",
                      copy: "Copy report",
                      share: "Share report",
                    }[mode]
                  }
                </button>
              ),
            )}
          </div>
        </div>
      )}
      <p role="status">{notice}</p>
      {recover && (
        <a
          className="inline-flex min-h-11 items-center text-ink underline"
          href="/app"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open saved comparisons in a new tab
        </a>
      )}
    </div>
  );
}
