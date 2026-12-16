"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { UIMessage } from "ai";
import { CommitmentPlanner } from "./CommitmentPlanner";
import { useReading } from "./ReadingPreferences";
import { focusOf } from "@/lib/presentation";
import { evidenceFor } from "@/lib/focused-evidence";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { replyToOffer } from "@/lib/refine-event";
import { Sheet } from "./ui/Sheet";
import { DecisionLab } from "./DecisionLab";
import { RateCardNote } from "./RateCardNote";
import { Limits, GpComparison } from "./DecisionTools";
const wide = "(min-width: 1200px)";
const watch = (cb: () => void) => {
  const m = matchMedia(wide);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const button = "min-h-11 text-left font-medium text-accent hover:underline";
export default function ComparisonCanvas({
  turn,
  messages,
  chatId,
  halted,
  close,
}: {
  turn: string;
  messages: UIMessage[];
  chatId: string;
  halted: ReadonlySet<string>;
  close: () => void;
}) {
  const { copy, language } = useReading();
  const desktop = useSyncExternalStore(
    watch,
    () => matchMedia(wide).matches,
    () => false,
  );
  const rows = useMemo(
    () =>
      messages.flatMap((m) => {
        if (m.role !== "assistant" || focusOf(m) || halted.has(m.id)) return [];
        const data = evidenceFor(m);
        return data?.comparable ? [{ ...data, id: m.id }] : [];
      }),
    [messages, halted],
  );
  const key = "truequote.canvas." + chatId;
  const [pins, pin] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter((v) => typeof v === "string").slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [selected, select] = useState(turn);
  const row = rows.find((r) => r.id === selected) ?? rows.at(-1);
  const [tab, change] = useState("Explore");
  const all = rows.flatMap((r, i) =>
    r.offers.map((o) => ({
      offer: o,
      row: r,
      id: JSON.stringify([r.id, o.productId]),
      number: i + 1,
    })),
  );
  function toggle(id: string) {
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id].slice(0, 6);
    pin(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Optional. */
    }
  }
  const content = row ? (
    <div className="space-y-4 text-body wrap-anywhere text-ink">
      <label className="block">
        Comparison
        <select
          className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
          value={row.id}
          onChange={(e) => {
            select(e.target.value);
            change("Explore");
          }}
        >
          {rows.map((r, i) => (
            <option key={r.id} value={r.id}>
              {i + 1} · {r.offers[0].provider} ·{" "}
              {r.chips.map((c) => c.label).join(" · ") || r.offers[0].name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-x-4 border-b border-line">
        {[
          "Explore",
          "Pin offers",
          "Household",
          "Budget",
          ...(row.offers[0].category === "medical" && row.offers.length > 1 ? ["GP visits"] : []),
        ].map((t) => (
          <button
            key={t}
            type="button"
            className={button + " aria-pressed:border-b-2 aria-pressed:border-accent"}
            aria-pressed={tab === t}
            onClick={() => change(t)}
          >
            <span lang={language}>
              {(
                {
                  Explore: copy.explore,
                  "Pin offers": copy.pin,
                  Household: copy.house,
                  Budget: copy.limit,
                } as Record<string, string>
              )[t] ?? t}
            </span>
          </button>
        ))}
      </div>
      <div hidden={tab !== "Household"}>
        <CommitmentPlanner
          items={all.filter((v) => pins.includes(v.id))}
          close={close}
          pin={() => change("Pin offers")}
        />
      </div>
      <div key={row.id}>
        <div hidden={tab !== "Explore"}>
          <DecisionLab
            months={row.months}
            offers={row.offers}
            turn={row.id}
            scope={key + "." + row.id}
            close={close}
          />
        </div>
        <div hidden={tab !== "Budget"}>
          <Limits offers={row.offers} expanded />
        </div>
        {tab === "GP visits" && (
          <GpComparison offers={row.offers} storageKey={"truequote.gp." + chatId + "." + row.id} />
        )}
        {tab === "Pin offers" && (
          <div className="space-y-3">
            <p>
              Pin up to six offers across comparisons in this tab. Inputs and periods may differ.
              Check the original terms before comparing.
            </p>
            {all
              .filter((item) => item.row === row)
              .map(({ offer: o, id }) => (
                <label key={id} className="flex min-h-11 items-center gap-3">
                  <input
                    className="size-5 shrink-0 accent-accent"
                    type="checkbox"
                    checked={pins.includes(id)}
                    disabled={pins.length >= 6 && !pins.includes(id)}
                    onChange={() => toggle(id)}
                  />
                  {o.provider} · {o.name}
                </label>
              ))}
            {all
              .filter((v) => pins.includes(v.id))
              .map(({ offer: o, row: r, id, number }) => (
                <section className="space-y-1 border-t border-line pt-3" key={id}>
                  <strong>
                    {number} · {o.provider} · {o.name}
                  </strong>
                  <p>{r.chips.map((c) => c.label).join(" · ")}</p>
                  <p className="text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
                  <p className="font-semibold tabular-nums">{formatZar(o.monthlyZar)} a month</p>
                  <RateCardNote productId={o.productId} />
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className={button}
                      onClick={() => {
                        close();
                        replyToOffer(o, "the catch", o.finePrintCatch, r.id, "catch");
                      }}
                    >
                      Ask about this offer
                    </button>
                    <button type="button" className={button} onClick={() => toggle(id)}>
                      Unpin
                    </button>
                  </div>
                </section>
              ))}
          </div>
        )}
      </div>
      <button
        type="button"
        className={button}
        onClick={() => {
          close();
          requestAnimationFrame(() => {
            const el = document.getElementById("answer-" + row.id);
            el?.focus({ preventScroll: true });
            el?.scrollIntoView({ block: "start" });
          });
        }}
      >
        Return to the original answer
      </button>
    </div>
  ) : (
    <p>
      Complete a verified comparison first. Older offers with changed rates need a fresh comparison.
    </p>
  );
  return desktop ? (
    <aside
      aria-label="Comparison canvas"
      className="comparison-canvas fixed inset-y-0 right-0 z-40 w-[26rem] overflow-y-auto overscroll-contain border-l border-line bg-shell px-5 pb-8"
    >
      <header className="sticky top-0 z-10 mb-3 flex items-center justify-between border-b border-line bg-shell py-2">
        <h2 className="text-title-3 font-semibold">Comparison canvas</h2>
        <button type="button" className={button} onClick={close}>
          Close
        </button>
      </header>
      {content}
    </aside>
  ) : (
    <Sheet open title="Comparison canvas" onClose={close}>
      {content}
    </Sheet>
  );
}
