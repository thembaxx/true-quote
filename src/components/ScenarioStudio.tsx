"use client";
import { useWorkingLimit } from "./WorkingArea";
import { useReading } from "./ReadingPreferences";
import { useState, useEffect } from "react";
import { budgetTrial, claimLimit, metricValue } from "@/lib/decision-lab";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { readRand } from "@/lib/entry-values";
import { dispatchFillIntent } from "@/lib/refine-event";
import { keepTree, tabOnly } from "@/lib/branches";
import { useQuoteDrop } from "./QuoteDrop";
import { Disclosure } from "./ui/Accordion";
import { Select } from "./ui/Select";
import { Checkbox } from "./ui/Checkbox";
const field =
  "block w-full min-h-11 rounded-input border border-line-strong bg-shell px-2 tabular-nums";
const action = "min-h-11 text-left font-medium text-accent hover:underline disabled:text-ink-muted";
type Snapshot = { limit: string; extra: string; claims: number };
type Trial = Snapshot & { name: string; versions?: Snapshot[] };
function validSnapshot(x: Snapshot) {
  return (
    !!x &&
    typeof x.limit === "string" &&
    readRand(x.limit) !== null &&
    typeof x.extra === "string" &&
    readRand(x.extra) !== null &&
    Number.isInteger(x.claims) &&
    x.claims >= 0 &&
    x.claims <= 12
  );
}
function load(key: string | undefined) {
  try {
    const rows = key && JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (Array.isArray(rows))
      return rows
        .filter(
          (x): x is Trial =>
            x &&
            typeof x.name === "string" &&
            x.name.length <= 48 &&
            validSnapshot(x) &&
            (!x.versions ||
              (Array.isArray(x.versions) &&
                x.versions.length <= 5 &&
                x.versions.every(validSnapshot))),
        )
        .slice(0, 6);
  } catch {}
  return [];
}
const money = (v: number) => formatZar(Math.abs(v));
export function ScenarioStudio({
  offers,
  scope,
  expanded,
  close,
}: {
  offers: InlineOffer[];
  scope?: string;
  expanded?: boolean;
  close?: () => void;
}) {
  const maxClaims = Math.min(12, ...offers.map(claimLimit));
  const key = scope && scope + ".trials";
  const [saved, set] = useState<Trial[]>(() => load(key));
  const [undo, remember] = useState<Trial[] | null>(null);
  const [notice, say] = useState("");
  const [locked, lock] = useState(false);
  const work = useWorkingLimit(scope);
  const [draft, edit] = useState<Trial>({ name: "", limit: work.limit, extra: "0", claims: 0 });
  const { copy } = useReading();
  const { values } = useQuoteDrop();
  const insurance = offers.every(
    (o) => o.category === "insurance" && metricValue(o, "excessZar") !== null,
  );
  useEffect(() => {
    const sync = (e: Event) => {
      if (key && (e as CustomEvent).detail === key) {
        set(load(key));
        remember(null);
      }
    };
    window.addEventListener("truequote:trials", sync);
    return () => window.removeEventListener("truequote:trials", sync);
  }, [key]);
  function commit(rows: Trial[], revert = false) {
    set(rows);
    try {
      if (!key) throw Error();
      if (rows.length) sessionStorage.setItem(key, JSON.stringify(rows));
      else sessionStorage.removeItem(key);
      window.dispatchEvent(new CustomEvent("truequote:trials", { detail: key }));
      say(
        tabOnly()
          ? "Updated for this tab only."
          : keepTree(true)
            ? "Saved on this device."
            : "Updated in this tab. Could not update the saved comparison on this device.",
      );
    } catch {
      say("Storage unavailable. Changes last only while this view stays open.");
    }
    remember(revert ? null : saved);
  }
  function results(t: Trial) {
    const limit = readRand(t.limit),
      extra = readRand(t.extra);
    if (limit === null || extra === null) return [];
    return offers.flatMap((o) => {
      const r = budgetTrial(o, limit, extra, insurance ? t.claims : 0);
      return r ? [{ o, ...r }] : [];
    });
  }
  const live = results(draft);
  const valid = live.length === offers.length && !!draft.name.trim();
  const existing = saved.findIndex((t) => t.name.toLowerCase() === draft.name.trim().toLowerCase());
  return (
    <Disclosure
      label={<>Scenario Studio, {saved.length} saved</>}
      triggerClassName={action}
      className="border-t border-line"
      contentClassName="pb-0"
      defaultOpen={expanded}
    >
      <div className="space-y-3 py-2">
        <p>
          Preview each offer against the same budget. Only the displayed monthly payment and your
          added costs are included. Original quotes stay unchanged.
        </p>
        {insurance && (
          <p className="text-catch">
            {maxClaims < 12
              ? "Damage claims after day 90 only. Excesses increase with each claim. Premiums stay unchanged."
              : "Annual estimates assume unchanged premiums and one full excess per covered claim. Check exclusions and whether the excess applies."}
          </p>
        )}
        <label className="block">
          {copy.budget} (R)
          <input
            className={field}
            inputMode="decimal"
            value={draft.limit}
            onChange={(e) => edit({ ...draft, limit: e.target.value })}
          />
        </label>
        <label className="block">
          {copy.other} (R)
          <input
            className={field}
            inputMode="decimal"
            value={draft.extra}
            onChange={(e) => edit({ ...draft, extra: e.target.value })}
          />
        </label>
        {work.limit && draft.limit !== work.limit && (
          <button
            type="button"
            className={action}
            onClick={() => edit({ ...draft, limit: work.limit })}
          >
            Load working limit, {money(Number(work.limit))}
          </button>
        )}
        {scope &&
          readRand(draft.limit) !== null &&
          readRand(draft.extra) === 0 &&
          draft.limit !== work.limit && (
            <button
              type="button"
              className={action}
              onClick={() => work.apply(String(readRand(draft.limit)))}
            >
              Apply budget to this answer
            </button>
          )}
        {insurance && (
          <div className="flex flex-wrap gap-x-4">
            {[0, 1, 2].map((n) => (
              <button
                type="button"
                key={n}
                className={action}
                onClick={() => edit({ ...draft, claims: n })}
              >
                {n === 0 ? "No claims" : n === 1 ? "One claim" : "Two claims"}
              </button>
            ))}
          </div>
        )}
        {saved.length > 1 && (
          <Disclosure
            label="Merge saved assumptions"
            triggerClassName={action}
            contentClassName="pb-0"
          >
            <p>
              Choose individual inputs to build a new scenario. The original scenarios stay
              unchanged.
            </p>
            {(["limit", "extra", "claims"] as const)
              .filter((k) => insurance || k !== "claims")
              .map((k) => (
                <div key={k} className="block">
                  <span className="text-ink-muted">
                    {k === "limit" ? copy.budget : k === "extra" ? copy.other : "Claims"}
                  </span>
                  <Select
                    label={k === "limit" ? copy.budget : k === "extra" ? copy.other : "Claims"}
                    value=""
                    placeholder={`Keep current value, ${draft[k]}`}
                    onChange={(value) => {
                      if (value !== "") edit({ ...draft, name: "", [k]: saved[Number(value)][k] });
                    }}
                    options={saved.map((t, i) => ({
                      value: String(i),
                      label: `${t.name}, ${t[k]}`,
                    }))}
                  />
                </div>
              ))}
          </Disclosure>
        )}
        {values.baseline && (
          <button
            type="button"
            className={action}
            onClick={() => edit({ ...draft, limit: values.baseline })}
          >
            Use reviewed payment as budget, {money(Number(values.baseline))}
          </button>
        )}
        {insurance && (
          <label className="block">
            Covered claims, {draft.claims}
            <input
              type="range"
              min={0}
              max={maxClaims}
              value={draft.claims}
              className="block h-11 w-full accent-accent"
              onChange={(e) => edit({ ...draft, claims: e.target.valueAsNumber })}
            />
          </label>
        )}
        {live.length > 0 && <h4 className="font-semibold">Check each gap</h4>}
        <p role="status" className="text-body text-ink-muted">
          {live.length
            ? `${live.filter(({ left }) => left >= 0).length} of ${live.length} fit the monthly budget including added costs.`
            : "Enter both amounts in rand. Use zero for no added costs."}
        </p>
        <div className="divide-y divide-line">
          {live.map(({ o, left, monthly, events, annual }) => (
            <div key={o.productId} className="space-y-1 py-3">
              <strong>
                {o.provider}, {o.name}
              </strong>
              <p className="text-catch">{o.finePrintCatch}</p>
              <p className="tabular-nums">
                {money(monthly)} monthly,{" "}
                <strong>
                  {money(left)} {left < 0 ? copy.over : copy.left}
                </strong>
              </p>
              <div aria-hidden className="my-2 h-1 overflow-hidden rounded-full bg-inset">
                <div
                  className={
                    "h-full origin-left motion-safe:transition-transform motion-safe:duration-150 " +
                    (left < 0 ? "bg-catch" : "bg-accent-fill")
                  }
                  style={{
                    transform: `scaleX(${Math.min(1, monthly / Math.max(0.01, readRand(draft.limit) ?? 0))})`,
                  }}
                />
              </div>
              {annual !== null && (
                <p>
                  {money(annual)} yearly including {money(events)} in excesses
                </p>
              )}
              <Disclosure
                label={copy.calculation}
                triggerClassName={action}
                contentClassName="pb-0"
              >
                <p>
                  {money(o.monthlyZar)} payment + {money(readRand(draft.extra)!)} other costs ={" "}
                  {money(monthly)} each month.
                </p>
                {annual !== null && (
                  <p>
                    12 × {money(monthly)} + {money(events)} in excesses = {money(annual)}.
                  </p>
                )}
              </Disclosure>
            </div>
          ))}
        </div>
        <p className="text-ink-muted">
          {tabOnly()
            ? "Scenarios stay in this tab."
            : "Saving keeps the conversation and these amounts on this device."}
        </p>
        <label className="block">
          {copy.scenario}
          <input
            maxLength={48}
            className={field}
            value={draft.name}
            onChange={(e) => edit({ ...draft, name: e.target.value })}
          />
        </label>
        <button
          type="button"
          className={action}
          disabled={!valid || (existing < 0 && saved.length >= 6)}
          onClick={() => {
            const old = saved[existing];
            const t: Trial = {
              name: draft.name.trim(),
              limit: draft.limit,
              extra: draft.extra,
              claims: draft.claims,
            };
            if (old)
              t.versions = [
                { limit: old.limit, extra: old.extra, claims: old.claims },
                ...(old.versions ?? []),
              ].slice(0, 5);
            commit(existing < 0 ? [...saved, t] : saved.map((x, i) => (i === existing ? t : x)));
          }}
        >
          {existing >= 0
            ? "Update named scenario"
            : saved.length >= 6
              ? "Remove a scenario to save another"
              : copy.save}
        </button>
        <p role="status">{notice}</p>
        {undo && (
          <button type="button" className={action} onClick={() => commit(undo, true)}>
            Undo scenario change
          </button>
        )}
        {saved.length > 0 && (
          <label className="flex min-h-11 items-center gap-2">
            <Checkbox checked={locked} onCheckedChange={lock} />
            Keep current budget when loading
          </label>
        )}
        {saved.map((t, i) => (
          <section key={t.name} className="space-y-2 border-t border-line pt-3">
            <strong>{t.name}</strong>
            <p>
              {money(readRand(t.limit)!)} budget, {money(readRand(t.extra)!)} other costs
              {insurance ? ", " + t.claims + " claims" : ""}
            </p>
            {!!t.versions?.length && (
              <Disclosure
                label={<>Earlier versions, {t.versions.length}</>}
                triggerClassName={action}
                contentClassName="pb-0"
              >
                <p>
                  Load an earlier version to preview it. Update the scenario to keep that version.
                </p>
                {t.versions.map((v, j) => (
                  <button
                    key={j}
                    type="button"
                    className={action + " block"}
                    onClick={() => edit({ ...v, name: t.name })}
                  >
                    Load {j + 1} {j === 0 ? "change" : "changes"} ago, {money(readRand(v.limit)!)}{" "}
                    budget, {money(readRand(v.extra)!)} costs
                    {insurance ? ", " + v.claims + " claims" : ""}
                  </button>
                ))}
              </Disclosure>
            )}
            {results(t).map(({ o, left, annual }, j) => {
              const delta = live[j] ? toZar(toCents(live[j].left) - toCents(left)) : 0;
              return (
                <p key={o.productId}>
                  {o.name}, {money(left)} {left < 0 ? "over" : "left"}
                  {annual !== null ? ", " + money(annual) + " yearly" : ""}
                  {delta !== 0
                    ? ", Preview leaves " + money(delta) + (delta > 0 ? " more" : " less")
                    : ""}
                </p>
              );
            })}
            <div className="flex flex-wrap gap-x-4">
              {["Load", "Duplicate"].map((v) => (
                <button
                  type="button"
                  className={action}
                  key={v}
                  onClick={() =>
                    edit({
                      ...t,
                      name: v === "Load" ? t.name : "",
                      limit: locked ? draft.limit : t.limit,
                    })
                  }
                >
                  {v}
                </button>
              ))}
              <button
                type="button"
                className={action}
                onClick={() => {
                  close?.();
                  requestAnimationFrame(() =>
                    dispatchFillIntent(
                      "Compare these offers against a monthly budget of " +
                        money(readRand(t.limit)!) +
                        " including " +
                        money(readRand(t.extra)!) +
                        " in other monthly costs." +
                        (insurance ? " Assume " + t.claims + " covered claims per year." : ""),
                      true,
                    ),
                  );
                }}
              >
                Add to draft
              </button>
              <button
                type="button"
                className={action}
                onClick={() => commit(saved.filter((_, j) => i !== j))}
              >
                Remove
              </button>
            </div>
          </section>
        ))}
      </div>
    </Disclosure>
  );
}
