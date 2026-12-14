"use client";
import { signal } from "@/lib/quality";

import { PlanPicker } from "./PlanPicker";
import { useState, useEffect } from "react";
import { useTurnId } from "./verify-context";
import { keepTree, tabOnly } from "@/lib/branches";
import { OfferGuide } from "./OfferGuide";
import { ImportQuote } from "./ImportQuote";
import { Scales, Stethoscope, ArrowBendUpLeft } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { type InlineOffer } from "@/lib/inline-result";
import { productSource, productLabel } from "@/lib/categories";
import { SCENARIOS } from "@/lib/data/medical-schemes";
import { compareGp, monthlyGap, MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import { OFFER_NUMERIC_ATTRIBUTES } from "@/lib/verify/fields";
import { replyToOffer } from "@/lib/refine-event";
import { duration, ease } from "@/lib/motion";

const action =
  "inline-flex min-h-11 items-center gap-2 text-left text-body font-medium text-accent hover:underline";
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
export function GpComparison({
  offers,
  storageKey,
}: {
  offers: InlineOffer[];
  storageKey?: string;
}) {
  const [saved, updateSaved] = useState<Scenario[]>(() => readScenarios(storageKey, offers));
  const active = saved.find((s) => s.active) ?? saved.at(-1);
  const [pair, setPair] = useState(active?.pair ?? [offers[0].productId, offers[1].productId]);
  const [visits, setVisits] = useState(active?.visits ?? 0);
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
        Annual premiums plus your share of GP visits only. Other care and benefit limits are
        excluded. Each visit uses a {formatZar(SCENARIOS.gp_visit.typicalCostZar)} benchmark (
        {SCENARIOS.gp_visit.note}).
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
          <p className="mt-1 text-catch">{o.finePrintCatch}</p>
        </div>
      ))}
      <label className="block">
        GP visits per year · {visits}
        <input
          className="block h-11 w-full accent-accent"
          type="range"
          min={0}
          max={MAX_GP_VISITS}
          value={visits}
          onChange={(e) => {
            setTyped(null);
            setVisits(e.target.valueAsNumber);
          }}
        />
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="size-11 rounded-control bg-inset"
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
          className="size-11 rounded-control bg-inset"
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
            : "Device save failed. Keep this tab open."}{" "}
          Select a scenario to restore it.
        </p>
      )}
      {saved.map((item, i) => {
        const [left, right] = item.pair.map((id) => offers.find((o) => o.productId === id)!);
        const cost = compareGp(left, right, item.visits)!;
        return (
          <div key={i} className="confirmed border-t border-line py-2">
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
              <button
                type="button"
                className={action}
                onClick={() => {
                  setTyped(null);
                  setVisits(item.visits);
                  setSaved(saved.map((row, index) => ({ ...row, active: index === i })));
                  setPair(item.pair);
                }}
              >
                Restore
              </button>
              <button
                type="button"
                className={action}
                onClick={() => setSaved(saved.filter((_, n) => n !== i))}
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
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-medium">
          Decision summary and provider questions
        </summary>
        <p>
          {productLabel(o.category, o.productId)} · {productSource(o.category, o.productId)}
        </p>
        <p>{inputs.join(" · ")}</p>
        {caveats.map((c, i) => (
          <p key={i}>{c}</p>
        ))}
        {prompts.map((q) => (
          <label key={q} className="flex min-h-11 items-center gap-3 py-2">
            <input
              type="checkbox"
              className="size-5 shrink-0"
              checked={done.includes(q)}
              onChange={(e) => {
                setCopy("");
                setDone(e.target.checked ? [...done, q] : done.filter((x) => x !== q));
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
          <textarea
            aria-label="Decision summary"
            readOnly
            className={field}
            value={summary}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
      </details>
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
  const matches = offers.filter((o) =>
    selected.every(({ key }) => {
      const value = key === "monthly" ? o.monthlyZar : o.attributes?.[key];
      return value !== undefined && (monthlyGap(value, limits[key]) ?? Infinity) <= 0;
    }),
  );
  return (
    <details open={expanded}>
      <summary className="min-h-11 cursor-pointer py-2 font-medium">
        Compare with what I pay and set limits
      </summary>
      <p>
        Use the same type of monthly payment. These checks compare prices only. A missing charge
        cannot pass a limit. Your entries stay in this reply.
      </p>
      <ImportQuote
        charges={options.map((o) => o.key)}
        apply={(key, value) => {
          if (key === "baseline") setBaseline(value);
          else setLimits({ ...limits, [key]: value });
        }}
      />
      <label className="mt-3 block">
        What I pay now per month (R)
        <input
          className={field}
          inputMode="decimal"
          value={baseline}
          onChange={(e) => setBaseline(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-1 gap-3 py-3 sm:grid-cols-2">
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
      <div role="status">
        {invalid
          ? "Enter amounts from zero to 100 000 000 with up to two decimal places."
          : (baseline || selected.length > 0) && (
              <>
                <p>
                  {matches.length} of {offers.length} options match.{" "}
                  {matches.length === 0 && "Adjust a limit or clear your filters."}
                </p>
                {matches.map((o) => {
                  const gap = monthlyGap(o.monthlyZar, baseline);
                  return (
                    <div key={o.productId} className="border-b border-line py-3">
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
    </details>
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
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) show(true);
      }}
    >
      <summary className="min-h-11 cursor-pointer py-2 font-medium text-accent">{summary}</summary>
      {picker}
      {seen && children}
    </details>
  );
}
export function DecisionTools({
  comparable = true,
  storageKey,
  offers,
  inputs,
  caveats,
}: {
  offers: InlineOffer[];
  comparable?: boolean;
  storageKey?: string;
  inputs: string[];
  caveats: string[];
}) {
  const [selected, setSelected] = useState(offers[0].productId);
  const offer = offers.find((o) => o.productId === selected) ?? offers[0];
  const reduce = useReducedMotion();
  return (
    <div className="review-tools min-w-0 divide-y divide-line text-body text-ink">
      <ReviewDisclosure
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
            <label className="block">
              Offer
              <select
                className={field}
                value={offer.productId}
                onChange={(e) => setSelected(e.target.value)}
              >
                {offers.map((o) => (
                  <option value={o.productId} key={o.productId}>
                    {offerName(o)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <PlanPicker label="Offer" selected={offer} offers={offers} choose={setSelected} />
          ))
        }
      >
        {comparable && <Limits offers={offers} />}
        {offers.map((o) => (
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
      {comparable && offers.length > 1 && offers.every((o) => o.category === "medical") && (
        <ReviewDisclosure
          summary={
            <>
              <Stethoscope aria-hidden className="size-5 shrink-0" />
              <span>Can GP visits change which plan costs less?</span>
            </>
          }
        >
          <GpComparison offers={offers} storageKey={storageKey} />
        </ReviewDisclosure>
      )}
    </div>
  );
}
