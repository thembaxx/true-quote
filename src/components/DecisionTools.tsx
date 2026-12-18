"use client";
import { LimitInsight } from "./WorkingArea";
import { signal } from "@/lib/quality";

import dynamic from "next/dynamic";
import { useReading } from "./ReadingPreferences";
import { useQuoteDrop } from "./QuoteDrop";
import { readRand } from "@/lib/entry-values";
const DecisionReview = dynamic(() => import("./DecisionReview").then((m) => m.DecisionReview), {
  // Reserve the measured loaded panel height (1162px mobile / 629px
  // desktop, 15 Dec 2026 audit) so the disclosure does not jump when
  // the review chunk lands.
  loading: () => (
    <p role="status" className="min-h-[1162px] lg:min-h-[629px]">
      Opening decision…
    </p>
  ),
});
import { PlanPicker } from "./PlanPicker";
import { useState, useEffect } from "react";
import { useTurnId } from "./verify-context";
import { keepTree, tabOnly } from "@/lib/branches";
import { OfferGuide } from "./OfferGuide";
import { ImportQuote } from "./ImportQuote";
import { Scales, Stethoscope, ArrowBendUpLeft } from "@phosphor-icons/react";
import { Button } from "./ui/Button";
import { Disclosure } from "./ui/Accordion";
import { motion, useReducedMotion } from "motion/react";
import { duration, ease } from "@/lib/motion";
import { type InlineOffer } from "@/lib/inline-result";
import { productSource, productLabel } from "@/lib/categories";
import { SCENARIOS } from "@/lib/data/medical-schemes";
import { compareGp, visitCurve, monthlyGap, MAX_GP_VISITS } from "@/lib/engine/explore";
import { keepMoneyTogether } from "@/lib/keep-money";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { replyToOffer } from "@/lib/refine-event";
import { Select } from "./ui/Select";
import { Checkbox } from "./ui/Checkbox";
import { Textarea } from "./ui/Textarea";

const action =
  "inline-flex min-h-11 items-center gap-2 rounded-control text-left text-body font-medium text-accent underline-offset-4 transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50";
const field =
  "block min-h-11 w-full min-w-0 rounded-input border border-line-strong bg-shell px-3 text-body text-ink";
const questions = {
  medical: [
    "Is my preferred hospital in the network?",
    "Which visits require a co-payment or referral?",
    "Which waiting periods and annual limits apply?",
  ],
  credit: [
    "Which fees are included in the monthly amount?",
    "Can the rate change?",
    "What is the total payable, including compulsory charges?",
  ],
  insurance: [
    "When does the excess apply?",
    "Which claims are excluded?",
    "Can more than one excess apply to a claim?",
  ],
};

function offerName(o: InlineOffer) {
  return o.provider + " · " + o.name;
}

type Scenario = { active?: boolean; name: string; pair: string[]; visits: number };
function readScenarios(key: string | undefined, offers: InlineOffer[]): Scenario[] {
  if (!key) return [];
  try {
    const records: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (!Array.isArray(records)) return [];
    return records.filter((item) => {
      if (
        !item ||
        typeof item.name !== "string" ||
        !Array.isArray(item.pair) ||
        item.pair.length !== 2
      )
        return false;
      const [a, b] = item.pair.map((id: unknown) => offers.find((o) => o.productId === id));
      return a && b && compareGp(a, b, item.visits);
    });
  } catch {
    return [];
  }
}
function ScenarioDiff({
  saved,
  offers,
  restore,
}: {
  saved: Scenario[];
  offers: InlineOffer[];
  restore: (s: Scenario) => void;
}) {
  const [indices, choose] = useState([0, 1]);
  const selected = indices.map((i) => saved[i]);
  const [left, right] = selected;
  const outcomes = selected.map((row) => {
    const pair = row.pair.map((id) => offers.find((o) => o.productId === id)!);
    const cost = compareGp(pair[0], pair[1], row.visits)!;
    return new Map([
      [pair[0].productId, cost.first],
      [pair[1].productId, cost.second],
    ]);
  });
  const ids = [...new Set([...left.pair, ...right.pair])];
  return (
    <Disclosure
      label="Compare saved scenarios"
      triggerClassName={action}
      className="review-disclosure"
      contentClassName="pb-0"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {selected.map((row, i) => (
          <div key={i} className="min-w-0">
            <div>
              <span className="text-ink-muted">Scenario {i + 1}</span>
              <Select
                label={`Scenario ${i + 1}`}
                value={String(indices[i])}
                onChange={(value) => choose(indices.map((x, j) => (i === j ? Number(value) : x)))}
                options={saved.map((item, n) => ({
                  value: String(n),
                  label: `${n + 1} · ${item.name} · ${item.visits} visits`,
                  disabled: indices[1 - i] === n,
                }))}
              />
            </div>
            <button type="button" className={action} onClick={() => restore(row)}>
              Restore scenario {i + 1}
            </button>
          </div>
        ))}
      </div>
      <p className="py-3">
        Annual premiums and GP visits only · {left.visits} → {right.visits} visits. Other care is
        excluded.
      </p>
      {ids.map((id) => {
        const offer = offers.find((o) => o.productId === id)!;
        const a = outcomes[0].get(id),
          b = outcomes[1].get(id);
        const delta = a !== undefined && b !== undefined ? toCents(b) - toCents(a) : null;
        return (
          <section key={id} className="space-y-2 border-t border-line py-3">
            <strong>{offerName(offer)}</strong>
            <p className="text-catch">{keepMoneyTogether(offer.finePrintCatch)}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[a, b].map((amount, i) => (
                <p key={i} className="tabular-nums">
                  Scenario {i + 1} · {amount === undefined ? "Not selected" : formatZar(amount)}
                </p>
              ))}
            </div>
            {delta !== null && (
              <p className="font-semibold">
                {delta === 0
                  ? "Unchanged"
                  : formatZar(toZar(Math.abs(delta))) +
                    (delta < 0 ? " less" : " more") +
                    " in scenario 2"}
              </p>
            )}
          </section>
        );
      })}
    </Disclosure>
  );
}
function VisitChart({
  a,
  b,
  visits,
  choose,
}: {
  a: InlineOffer;
  b: InlineOffer;
  visits: number;
  choose: (n: number) => void;
}) {
  const series = visitCurve(a, b);
  if (!series) return null;
  const gap = series[visits];
  const limit = Math.max(1, ...series.map(Math.abs));
  const y = (v: number) => 52 - (44 * v) / limit;
  const x = (n: number) => 8 + (n * 284) / MAX_GP_VISITS;
  const cheaper = gap > 0 ? b : a;
  return (
    <div className="space-y-1">
      <p className="text-ink-muted">
        Drag to explore the annual difference · {a.name} minus {b.name}
      </p>
      <p className="font-medium tabular-nums">
        {gap === 0
          ? "Equal annual costs"
          : cheaper.name + " costs " + formatZar(Math.abs(gap)) + " less a year"}{" "}
        at {visits} {visits === 1 ? "visit" : "visits"}.
      </p>
      <div className="relative rounded-input bg-inset focus-within:outline-2 focus-within:outline-accent">
        <svg
          aria-hidden="true"
          viewBox="0 0 300 104"
          preserveAspectRatio="none"
          className="h-28 w-full text-accent"
        >
          <path d="M8 52 H292" stroke="currentColor" strokeDasharray="3 4" opacity=".65" />
          <polyline
            points={series.map((v, i) => x(i) + "," + y(v)).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <path d={"M" + x(visits) + " 4 V100"} stroke="currentColor" opacity=".55" />
        </svg>
        <span
          aria-hidden
          className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-shell bg-accent-fill"
          style={{ left: x(visits) / 3 + "%", top: (y(gap) * 100) / 104 + "%" }}
        />
        <input
          aria-label="Explore annual difference by visit count"
          aria-valuetext={visits + " GP visits per year"}
          type="range"
          min={0}
          max={MAX_GP_VISITS}
          value={visits}
          onChange={(e) => choose(e.target.valueAsNumber)}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <div className="flex justify-between text-ink-muted">
        <span>0 visits</span>
        <span>Dashed line · equal</span>
        <span>{MAX_GP_VISITS} visits</span>
      </div>
    </div>
  );
}
export function GpComparison({
  offers,
  storageKey,
}: {
  offers: InlineOffer[];
  storageKey?: string;
}) {
  const { lite } = useReading();
  const [saved, updateSaved] = useState<Scenario[]>(() => readScenarios(storageKey, offers));
  const active = saved.find((s) => s.active) ?? saved.at(-1);
  const [pair, setPair] = useState(active?.pair ?? [offers[0].productId, offers[1].productId]);
  const [visits, setVisits] = useState(active?.visits ?? 0);
  const [removed, undo] = useState<{ row: Scenario; index: number } | null>(null);
  function restoreScenario(item: Scenario) {
    setTyped(null);
    setVisits(item.visits);
    setPair(item.pair);
    setSaved(saved.map((row) => ({ ...row, active: row === item })));
  }
  const [typed, setTyped] = useState<string | null>(null);
  const [scope, setScope] = useState(() => {
    try {
      return tabOnly()
        ? "tab"
        : storageKey && !sessionStorage.getItem("truequote.archiveWarning")
          ? "device"
          : "failed";
    } catch {
      return "failed";
    }
  });
  useEffect(() => {
    const sync = () => {
      updateSaved(readScenarios(storageKey, offers));
      setScope(
        tabOnly()
          ? "tab"
          : sessionStorage.getItem("truequote.archiveWarning")
            ? "failed"
            : "device",
      );
    };
    if (!storageKey) return;
    window.addEventListener(storageKey, sync);
    return () => window.removeEventListener(storageKey, sync);
  }, [offers, storageKey]);
  function setSaved(next: Scenario[]) {
    updateSaved(next);
    if (!storageKey) return;
    try {
      if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
      if (!tabOnly() && !keepTree(true)) {
        signal("save-failed");
        sessionStorage.setItem("truequote.archiveWarning", "1");
      }
      window.dispatchEvent(new Event(storageKey));
    } catch {
      signal("save-failed");
      setScope("failed");
    }
  }
  const [title, setTitle] = useState("");
  const [a, b] = pair.map((id) => offers.find((o) => o.productId === id)!);
  const result = compareGp(a, b, visits);
  if (!result)
    return <p>These plans have no matching GP benchmark. Ask the scheme for its visit charge.</p>;
  const higher = result.initiallyHigher === a.productId ? a : b;
  const max = Math.max(result.first, result.second);
  return (
    <div className="space-y-3">
      <p>
        Compare 0 to {MAX_GP_VISITS} visits a year. Annual premiums plus your share of GP visits
        only. Other care and benefit limits are excluded. Each visit uses a{" "}
        {formatZar(SCENARIOS.gp_visit.typicalCostZar)} benchmark ({SCENARIOS.gp_visit.note}).
      </p>
      {[a, b].map((o, i) => (
        <div key={i}>
          <PlanPicker
            label={"Plan " + (i + 1)}
            selected={o}
            offers={offers}
            exclude={pair[1 - i]}
            choose={(id) => setPair(pair.map((v, j) => (j === i ? id : v)))}
          />
          <p className="mt-1 text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
        </div>
      ))}
      {lite ? (
        <label>
          GP visits
          <input
            type="range"
            min={0}
            max={MAX_GP_VISITS}
            value={visits}
            className="block min-h-11 w-full accent-accent"
            onChange={(e) => {
              setTyped(null);
              setVisits(e.target.valueAsNumber);
            }}
          />
        </label>
      ) : (
        <VisitChart
          a={a}
          b={b}
          visits={visits}
          choose={(n) => {
            setTyped(null);
            setVisits(n);
          }}
        />
      )}
      {result.switchAt !== null && (
        <button
          type="button"
          className={action}
          onClick={() => {
            setTyped(null);
            setVisits(result.switchAt!);
          }}
        >
          Show first switch · {result.switchAt} visits
        </button>
      )}
      <p>GP visits per year · {visits}</p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="size-11 rounded-control bg-inset transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-muted disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          disabled={visits === 0}
          aria-label="One fewer visit"
          onClick={() => {
            setTyped(null);
            setVisits(visits - 1);
          }}
        >
          −
        </button>
        <input
          inputMode="numeric"
          className="min-h-11 w-16 rounded-input border border-line-strong bg-shell text-center tabular-nums"
          aria-label="Exact visits per year"
          value={typed ?? visits}
          onChange={(e) => {
            const raw = e.target.value;
            if (!/^\d*$/.test(raw)) return;
            setTyped(raw);
            if (raw !== "" && Number(raw) <= MAX_GP_VISITS) setVisits(Number(raw));
          }}
          onBlur={() => {
            if (typed !== "" && Number(typed) <= MAX_GP_VISITS) setTyped(null);
          }}
        />
        <button
          className="size-11 rounded-control bg-inset transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-muted disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          disabled={visits >= MAX_GP_VISITS}
          aria-label="One more visit"
          onClick={() => {
            setTyped(null);
            setVisits(visits + 1);
          }}
        >
          +
        </button>{" "}
        visits per year
      </div>
      {typed !== null && (!typed || Number(typed) > MAX_GP_VISITS) && (
        <p role="alert">
          Use 0 to {MAX_GP_VISITS} visits. The comparison still uses {visits}.
        </p>
      )}
      <div aria-live="polite" className="space-y-3">
        {[result.first, result.second].map((amount, i) => (
          <div key={pair[i]}>
            <div className="flex flex-wrap justify-between gap-1">
              <span>{[a, b][i].name}</span>
              <strong className="tabular-nums">{formatZar(amount)}</strong>
            </div>
            <div aria-hidden className="mt-1 h-2 rounded-full bg-inset">
              <div
                className={
                  "h-full origin-left rounded-full motion-safe:transition-transform duration-micro " +
                  (i ? "bg-ink" : "bg-accent-fill")
                }
                style={{ transform: "scaleX(" + amount / max + ")" }}
              />
            </div>
          </div>
        ))}
        <p>
          {result.identical ? (
            "Both plans cost the same across this range."
          ) : (
            <>
              {result.tie !== null && "Equal cost at " + result.tie + " GP visits. "}
              {result.switchAt !== null
                ? (Math.min(result.tie ?? result.switchAt, result.switchAt) > 0
                    ? (higher === a ? b : a).name +
                      " costs less through " +
                      (Math.min(result.tie ?? result.switchAt, result.switchAt) - 1) +
                      " visits. "
                    : "") +
                  higher.name +
                  " costs less from " +
                  result.switchAt +
                  " visits a year."
                : result.tie === 0
                  ? result.first === result.second
                    ? "Move the slider to compare costs after the tie."
                    : (result.first < result.second ? a : b).name +
                      " costs less from one visit a year."
                  : "The cheaper plan does not switch within this range."}
            </>
          )}
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setSaved([
            ...saved.map((row) => ({ ...row, active: false })),
            {
              active: true,
              pair,
              visits,
              name: title.trim() || "GP visits · " + a.name.slice(0, 30),
            },
          ]);
          setTitle("");
        }}
      >
        <label className="min-w-0 flex-1">
          Scenario name
          <input
            className={field}
            maxLength={48}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={typed !== null && (!typed || Number(typed) > MAX_GP_VISITS)}
          className={action}
        >
          Keep scenario
        </button>
      </form>
      <p className="text-callout text-ink-muted">
        {tabOnly()
          ? "New scenarios stay in this tab."
          : "Keeping a scenario saves this comparison and its details on this device."}
      </p>
      {saved.length > 0 && (
        <p role="status" className="text-ink-muted">
          {scope !== "failed"
            ? scope === "tab"
              ? "Saved in this tab."
              : "Saved on this device."
            : "Device save failed. Keep this tab open."}
        </p>
      )}
      {removed && (
        <button
          type="button"
          className={action}
          onClick={() => {
            const next = [...saved];
            next.splice(removed.index, 0, { ...removed.row, active: false });
            setSaved(next);
            undo(null);
          }}
        >
          Undo removal · {removed.row.name}
        </button>
      )}
      {saved.length > 1 && (
        <ScenarioDiff key={saved.length} saved={saved} offers={offers} restore={restoreScenario} />
      )}
      {saved.map((item, i) => {
        const [left, right] = item.pair.map((id) => offers.find((o) => o.productId === id)!);
        const cost = compareGp(left, right, item.visits)!;
        return (
          <div
            key={i}
            className="confirmed relative border-l-2 border-line py-2 pl-4 before:absolute before:top-6 before:-left-1.5 before:size-2.5 before:rounded-full before:bg-accent-fill"
          >
            <input
              className={field}
              aria-label={"Rename scenario " + (i + 1)}
              maxLength={48}
              value={item.name}
              onBlur={() => setSaved(saved)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              onChange={(e) =>
                updateSaved(saved.map((x, n) => (n === i ? { ...x, name: e.target.value } : x)))
              }
            />
            <p>
              {item.visits} GP visits · {left.name} {formatZar(cost.first)} · {right.name}{" "}
              {formatZar(cost.second)}
            </p>
            <div className="flex gap-5">
              <button type="button" className={action} onClick={() => restoreScenario(item)}>
                Restore
              </button>
              <button
                type="button"
                className={action}
                onClick={() => {
                  undo({ row: item, index: i });
                  setSaved(saved.filter((_, n) => n !== i));
                }}
              >
                Remove
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Decision({
  offer: o,
  inputs,
  caveats,
}: {
  offer: InlineOffer;
  inputs: string[];
  caveats: string[];
}) {
  const [copy, setCopy] = useState("");
  const [done, setDone] = useState<string[]>([]);
  const turn = useTurnId();
  const prompts = questions[o.category];
  const summary = [
    offerName(o),
    o.finePrintCatch,
    formatZar(o.monthlyZar) + " a month · indicative",
    productSource(o.category, o.productId),
    ...inputs,
    ...caveats,
    "Questions for the provider",
    ...prompts.map((q) => (done.includes(q) ? "[x] " : "[ ] ") + q),
  ].join("\n");
  return (
    <div className="space-y-3">
      <p className="text-catch">{o.finePrintCatch}</p>
      <button
        type="button"
        className={action}
        onClick={() => replyToOffer(o, "the catch", o.finePrintCatch, turn, "catch")}
      >
        Ask about the catch <ArrowBendUpLeft aria-hidden />
      </button>
      <OfferGuide offer={o} />
      <p className="font-medium">Choose a figure to ask Tru</p>
      <div className="divide-y divide-line">
        {[
          { key: "monthlyZar", label: "Monthly cost", value: formatZar(o.monthlyZar) },
          ...OFFER_NUMERIC_ATTRIBUTES.flatMap(({ key, label }) => {
            const n = o.attributes?.[key];
            return n === undefined || key === "impactZar"
              ? []
              : [
                  {
                    key,
                    label,
                    value: key.endsWith("Pct")
                      ? n + "%"
                      : key.endsWith("Zar")
                        ? formatZar(n)
                        : String(n),
                  },
                ];
          }),
        ].map((row) => (
          <button
            key={row.label}
            type="button"
            className={action + " flex w-full justify-between py-1"}
            onClick={() => replyToOffer(o, row.label, row.value, turn, row.key)}
          >
            <span>{row.label}</span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              {row.value}
              <ArrowBendUpLeft aria-hidden />
            </span>
          </button>
        ))}
      </div>
      <Disclosure
        label="Decision summary and provider questions"
        triggerClassName="py-2 font-medium"
        contentClassName="pb-0"
      >
        <div className="space-y-3 pt-1">
          <p>
            {productLabel(o.category, o.productId)} · {productSource(o.category, o.productId)}
          </p>
          <p>{inputs.join(" · ")}</p>
          {caveats.map((c, i) => (
            <p key={i}>{c}</p>
          ))}
          {prompts.map((q) => (
            <label key={q} className="flex min-h-11 items-center gap-3 py-2">
              <Checkbox
                checked={done.includes(q)}
                onCheckedChange={(checked) => {
                  setCopy("");
                  setDone(checked ? [...done, q] : done.filter((x) => x !== q));
                }}
              />
              {q}
            </label>
          ))}
          <button
            type="button"
            className={action}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(summary);
                setCopy("Copied");
              } catch {
                setCopy("Select the text to copy it.");
              }
            }}
          >
            Copy summary and questions
          </button>
          <p role="status">{copy}</p>
          {copy.startsWith("Select") && (
            <Textarea
              aria-label="Decision summary"
              readOnly
              value={summary}
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
        </div>
      </Disclosure>
    </div>
  );
}

const charges = new Set([
  "excessZar",
  "gpCopayZar",
  "specialistCopayZar",
  "admissionCopayZar",
  "initiationFeeZar",
  "monthlyServiceFeeZar",
  "monthlyFeeZar",
  "monthlyCreditLifeZar",
]);

export function Limits({ offers, expanded }: { offers: InlineOffer[]; expanded?: boolean }) {
  const quote = useQuoteDrop();
  const [baseline, setBaseline] = useState("");
  const [limits, setLimits] = useState<Record<string, string>>({});
  const options = [
    { key: "monthly", label: "Monthly payment" },
    ...OFFER_NUMERIC_ATTRIBUTES.filter(
      ({ key }) => charges.has(key) && offers.some((o) => o.attributes?.[key] !== undefined),
    ),
  ];
  const selected = options.filter(({ key }) => limits[key]);
  const invalid = [baseline, ...Object.values(limits)].some(
    (input) => input && monthlyGap(0, input) === null,
  );
  const ceiling = readRand(limits.monthly ?? "");
  const matches = offers.filter((o) =>
    selected.every(({ key }) => {
      const value = key === "monthly" ? o.monthlyZar : o.attributes?.[key];
      return value !== undefined && (monthlyGap(value, limits[key]) ?? Infinity) <= 0;
    }),
  );
  const lower =
    baseline && !invalid
      ? matches.filter((o) => (monthlyGap(o.monthlyZar, baseline) ?? 0) < 0).length
      : null;
  return (
    <Disclosure
      label="Compare with what I pay and set limits"
      triggerClassName="py-2 font-medium"
      contentClassName="pb-0"
      defaultOpen={expanded}
    >
      <div className="space-y-3 pt-1">
        <p>
          Compare the same cover or loan term. These checks compare monthly prices only. A missing
          charge cannot pass a limit. Your entries stay in this reply.
        </p>
        {Object.entries(quote.values).map(([key, value]) => {
          const label =
            key === "baseline" ? "current payment" : options.find((o) => o.key === key)?.label;
          return (
            label && (
              <button
                key={key}
                type="button"
                className={action}
                onClick={() => {
                  if (key === "baseline") setBaseline(value);
                  else setLimits({ ...limits, [key]: value });
                }}
              >
                Use reviewed {label} · {formatZar(Number(value))}
              </button>
            )
          );
        })}
        <ImportQuote
          charges={options.map((o) => o.key)}
          apply={(key, value) => {
            if (key === "baseline") setBaseline(value);
            else setLimits({ ...limits, [key]: value });
          }}
        />
        <label className="block">
          What I pay now per month (R)
          <input
            className={field}
            inputMode="decimal"
            value={baseline}
            onChange={(e) => setBaseline(e.target.value)}
          />
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {options.map(({ key, label }) => (
            <label key={key}>
              {label} limit (R)
              <input
                inputMode="decimal"
                className={field}
                value={limits[key] ?? ""}
                onChange={(e) => setLimits({ ...limits, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div role="status" className="space-y-3">
          {invalid
            ? "Enter amounts from zero to 100 000 000 with up to two decimal places."
            : (baseline || selected.length > 0) && (
                <>
                  <p>
                    {matches.length} of {offers.length} options match.{" "}
                    {matches.length === 0 && "Adjust a limit or clear your filters."}
                  </p>
                  {lower !== null && matches.length > 0 && (
                    <p className="my-2 font-medium">
                      {lower === 0
                        ? "No matching option has a lower monthly payment."
                        : lower === 1
                          ? "One matching option costs less per month."
                          : lower + " matching options cost less per month."}{" "}
                      Check separate fees and restrictions before switching.
                    </p>
                  )}
                  {ceiling !== null && ceiling > 0 && !baseline && selected.length === 1 && (
                    <div className="my-3 space-y-3">
                      <p>
                        Monthly payment against your limit · {formatZar(ceiling)}. Separate charges
                        still apply.
                      </p>
                      {offers.map((o) => {
                        const gap = monthlyGap(o.monthlyZar, limits.monthly)!;
                        return (
                          <div key={o.productId}>
                            <p className="font-medium">{offerName(o)}</p>
                            <p className="text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
                            <div
                              className="my-2 h-2 overflow-hidden rounded-full bg-inset"
                              aria-hidden
                            >
                              <div
                                className={
                                  "h-full origin-left rounded-full motion-safe:transition-transform duration-short " +
                                  (gap > 0 ? "bg-catch" : "bg-accent-fill")
                                }
                                style={{
                                  transform: "scaleX(" + Math.min(1, o.monthlyZar / ceiling) + ")",
                                }}
                              />
                            </div>
                            <p className="tabular-nums">
                              {formatZar(o.monthlyZar)} a month ·{" "}
                              {gap === 0
                                ? "At limit"
                                : formatZar(Math.abs(gap)) + (gap > 0 ? " over" : " left")}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {(ceiling === null || ceiling === 0 || !!baseline || selected.length > 1) &&
                    matches.map((o) => {
                      const gap = monthlyGap(o.monthlyZar, baseline);
                      return (
                        <div key={o.productId} className="space-y-1.5 border-b border-line py-3">
                          <p className="font-medium">{offerName(o)}</p>
                          <p className="text-catch">{o.finePrintCatch}</p>
                          {options
                            .filter(
                              (x) =>
                                x.key !== "monthly" &&
                                (limits[x.key] ||
                                  (x.key === "initiationFeeZar" &&
                                    o.attributes?.[x.key] !== undefined)),
                            )
                            .map(({ key, label }) => (
                              <p key={key}>
                                {label} · {formatZar(o.attributes![key]!)}
                              </p>
                            ))}
                          <p>
                            {formatZar(o.monthlyZar)} a month
                            {gap !== null &&
                              (gap === 0
                                ? " · Same as now"
                                : " · " +
                                  formatZar(Math.abs(gap)) +
                                  (gap > 0 ? " more" : " less") +
                                  " than now")}
                          </p>
                        </div>
                      );
                    })}
                </>
              )}
        </div>
        <button
          type="button"
          className={action}
          onClick={() => {
            setBaseline("");
            setLimits({});
          }}
        >
          Clear filters
        </button>
      </div>
    </Disclosure>
  );
}

function ReviewDisclosure({
  summary,
  children,
  picker,
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  picker?: React.ReactNode;
}) {
  const [seen, show] = useState(false);
  return (
    <Disclosure
      label={summary}
      triggerClassName="py-2 font-medium text-accent"
      contentClassName="pb-0"
      onOpenChange={(open) => {
        if (open) show(true);
      }}
    >
      {picker}
      {seen && <div className="space-y-3 pt-1">{children}</div>}
    </Disclosure>
  );
}
const ReadingRoom = dynamic(() => import("./ReadingRoom"));
export function DecisionTools({
  priority = "budget",
  comparable = true,
  storageKey,
  offers,
  inputs,
  caveats,
}: {
  offers: InlineOffer[];
  priority?: "gp" | "pair" | "budget";
  comparable?: boolean;
  storageKey?: string;
  inputs: string[];
  caveats: string[];
}) {
  const [reading, read] = useState(false);
  const turnId = useTurnId();
  const [selected, setSelected] = useState(offers[0].productId);
  const [seen, visit] = useState(() => new Set([offers[0].productId]));
  function choose(id: string) {
    visit((old) => new Set([...old, id]));
    setSelected(id);
  }
  const offer = offers.find((o) => o.productId === selected) ?? offers[0];
  const reduce = useReducedMotion();
  const budget = (
    <ReviewDisclosure
      key="budget"
      summary={
        <>
          <Scales aria-hidden className="size-5 shrink-0" />
          <span>
            {comparable
              ? "Ask about a figure or check my budget"
              : "Ask about a figure or review an offer"}
          </span>
        </>
      }
      picker={
        offers.length > 1 &&
        (offers.length <= 3 ? (
          <div className="block">
            <span className="text-ink-muted">Offer</span>
            <Select
              label="Offer"
              value={offer.productId}
              onChange={choose}
              options={offers.map((o) => ({ value: o.productId, label: offerName(o) }))}
            />
          </div>
        ) : (
          <PlanPicker label="Offer" selected={offer} offers={offers} choose={choose} />
        ))
      }
    >
      {comparable && <Limits offers={offers} />}
      {offers
        .filter((o) => seen.has(o.productId))
        .map((o) => (
          <motion.div
            key={o.productId}
            hidden={o !== offer}
            initial={false}
            animate={{ opacity: o === offer ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : duration.micro, ease: ease.out }}
          >
            <Decision offer={o} inputs={inputs} caveats={caveats} />
          </motion.div>
        ))}
    </ReviewDisclosure>
  );
  const pair = storageKey &&
    comparable &&
    offers.length > 1 &&
    offers.every(
      (o) =>
        o.category === offers[0].category &&
        productLabel(o.category, o.productId) ===
          productLabel(offers[0].category, offers[0].productId),
    ) && (
      <ReviewDisclosure key="pair" summary={<span>Review decision</span>}>
        <DecisionReview
          offers={offers}
          inputs={inputs}
          storageKey={storageKey.replace("truequote.gp.", "truequote.review.")}
        />
      </ReviewDisclosure>
    );
  const gp = comparable && offers.length > 1 && offers.every((o) => o.category === "medical") && (
    <ReviewDisclosure
      key="gp"
      summary={
        <>
          <Stethoscope aria-hidden className="size-5 shrink-0" />
          <span>Can GP visits change which plan costs less?</span>
        </>
      }
    >
      <GpComparison offers={offers} storageKey={storageKey} />
    </ReviewDisclosure>
  );
  return (
    <div className="review-tools min-w-0 divide-y divide-line text-body text-ink">
      {comparable && (
        <LimitInsight
          offers={offers}
          scope={storageKey?.replace("truequote.gp.", "truequote.canvas.")}
        />
      )}
      {comparable && turnId && offers.length > 1 && (
        <button
          type="button"
          className={action}
          onClick={() =>
            window.dispatchEvent(new CustomEvent("truequote:canvas", { detail: turnId }))
          }
        >
          Open comparison canvas ↗
        </button>
      )}
      {comparable && (
        <>
          <button type="button" className={action + " ml-3"} onClick={() => read(true)}>
            Reading mode
          </button>
          {reading && (
            <ReadingRoom
              offers={offers}
              inputs={inputs}
              caveats={caveats}
              close={() => read(false)}
            />
          )}
        </>
      )}
      {priority === "gp"
        ? [gp, budget, pair]
        : priority === "pair"
          ? [pair, budget, gp]
          : [budget, pair, gp]}
    </div>
  );
}
