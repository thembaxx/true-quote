"use client";
import { useState } from "react";
import { ArrowCounterClockwise, CaretLeft, CaretRight, CaretDown } from "@phosphor-icons/react";
import type { BalancePoint } from "@/lib/engine/money";
import { ComparisonMic } from "./ComparisonMic";
import { TermComparison } from "./cards/CompareTableCard";
import { ProviderTile } from "./ui/ProviderMark";
import { Select } from "./ui/Select";
import { terms } from "@/lib/entry-values";
import { buildComparableOptions, compareViews } from "@/lib/compare-attributes";
import { SCENARIOS, type MedicalScenario } from "@/lib/data/medical-schemes";
import { careScenarios, claimScenarios, repaymentScenarios } from "@/lib/engine/offer-scenarios";
import { formatZar as money } from "@/lib/engine/money";
import type { InlineAdjustmentContext, InlineOffer } from "@/lib/inline-result";

const careNames: Record<MedicalScenario, string[]> = {
  gp_visit: ["GP", "G P visit", "doctor visit"],
  specialist: ["specialist"],
  hospital_admission: ["hospital admission", "hospital"],
  day_surgery: ["day clinic", "day surgery"],
  chronic_medication: ["chronic medication", "chronic medicine"],
};
const numberWords: Record<number, string> = {
  6: "six",
  12: "twelve",
  24: "twenty four",
  36: "thirty six",
  48: "forty eight",
  60: "sixty",
  72: "seventy two",
};
function options(input: InlineAdjustmentContext) {
  if (input.kind === "medical")
    return (Object.keys(careNames) as MedicalScenario[]).map((key) => ({
      value: key,
      label: SCENARIOS[key].label,
      aliases: careNames[key],
    }));
  if (input.kind === "insurance" && input.product !== "life")
    return ["no claims", "one claim", "two claims", "three claims"].map((name, i) => ({
      value: String(i),
      label: i === 1 ? "1 claim" : i + " claims",
      aliases: [name],
    }));
  if (input.kind !== "credit" && input.kind !== "home-loan") return [];
  const choices = input.kind === "credit" ? terms.personal.choices : terms.home.choices;
  return [...new Set([...choices, input.termMonths])]
    .sort((a, b) => a - b)
    .map((n) => ({
      value: String(n),
      label: n + " months",
      aliases: [
        ...(numberWords[n] ? [numberWords[n] + " months"] : []),
        ...(n % 12 === 0 ? [n / 12 + " years"] : []),
      ],
    }));
}

function change(amount: number) {
  return amount === 0 ? "Unchanged" : money(Math.abs(amount)) + (amount > 0 ? " more" : " less");
}

function Split({
  first,
  second,
  labels,
}: {
  first: number;
  second: number;
  labels: [string, string];
}) {
  const total = first + second;
  return (
    <div className="space-y-2">
      {total > 0 && (
        <div aria-hidden className="flex h-3 overflow-hidden rounded-full bg-accent-fill">
          <div
            className="h-full bg-catch"
            style={{
              width: (first / total) * 100 + "%",
              backgroundImage:
                "repeating-linear-gradient(120deg,transparent 0 4px, rgb(255 255 255 / 0.25) 4px 6px)",
            }}
          />
        </div>
      )}
      {[first, second].map((amount, i) => (
        <div key={labels[i]} className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="text-ink-muted">
            <span
              aria-hidden
              className={`mr-2 inline-block size-2.5 ${i === 0 ? "bg-catch" : "rounded-full bg-accent-fill"}`}
            />
            {labels[i]}
          </span>
          <span className="figure font-medium tabular-nums">{money(amount)}</span>
        </div>
      ))}
    </div>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
      <span className="text-ink-muted">{label}</span>
      <span className="figure font-medium tabular-nums">{value}</span>
    </div>
  );
}

function BalanceChart({ points }: { points: BalancePoint[] }) {
  const [index, setIndex] = useState(0);
  const last = points.length - 1;
  if (last < 1 || points[0].balanceZar <= 0) return null;
  const months = points.map((point) => Number(point.label.replace("Month ", "")));
  if (!months[last] || months.some((n) => !Number.isFinite(n))) return null;
  const positions = points.map((p, i) => ({
    x: 6 + (288 * months[i]) / months[last],
    y: 6 + 78 * (1 - p.balanceZar / points[0].balanceZar),
  }));
  const line = positions.map((p) => p.x + "," + p.y).join(" ");
  const current = positions[index];
  return (
    <div className="grid gap-1 border-y border-line py-2">
      <div className="flex flex-wrap items-center justify-between">
        <span className="font-medium">Balance left</span>
        <div className="flex items-center">
          <button
            type="button"
            className="grid size-11 place-items-center text-accent disabled:text-ink-muted"
            aria-label="Previous balance"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <CaretLeft aria-hidden weight="bold" />
          </button>
          <span className="tabular-nums">{points[index].label}</span>
          <button
            type="button"
            className="grid size-11 place-items-center text-accent disabled:text-ink-muted"
            aria-label="Next balance"
            disabled={index === last}
            onClick={() => setIndex(index + 1)}
          >
            <CaretRight aria-hidden weight="bold" />
          </button>
        </div>
      </div>
      <strong role="status" className="figure text-xl font-semibold text-accent tabular-nums">
        <span className="sr-only">{points[index].label} </span>
        {money(points[index].balanceZar)}
      </strong>
      <svg aria-hidden viewBox="0 0 300 90" className="w-full text-accent">
        <polygon points={`6,84 ${line} 294,84`} fill="currentColor" opacity=".08" />
        {[6, 45, 84].map((y) => (
          <path
            key={y}
            d={`M6 ${y}H294`}
            stroke="currentColor"
            strokeDasharray="2 5"
            opacity=".25"
          />
        ))}
        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {positions.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={i === index ? 5 : 2} fill="currentColor" />
        ))}
        <circle cx={current.x} cy={current.y} r="2" className="fill-shell" />
      </svg>
      <div className="flex justify-between text-ink-muted">
        <span>{points[0].label}</span>
        <span>{points[last].label}</span>
      </div>
    </div>
  );
}

function Results({
  input,
  offers,
  value,
}: {
  input: InlineAdjustmentContext;
  offers: InlineOffer[];
  value: string;
}) {
  const care = input.kind === "medical" ? careScenarios(offers, value as MedicalScenario) : null;
  const claims = input.kind === "insurance" ? claimScenarios(input, offers, Number(value)) : null;
  const loans =
    input.kind === "credit" || input.kind === "home-loan"
      ? repaymentScenarios(input, offers, Number(value))
      : null;
  const event = care ? SCENARIOS[value as MedicalScenario] : null;
  return (
    <>
      <div className="space-y-1 rounded-input bg-inset px-4 py-3 text-ink-muted">
        {event && (
          <>
            <p>First event of the year. Check network rules and benefit limits with the scheme.</p>
            <Amount label="Example bill" value={money(event.typicalCostZar)} />
            <p>{event.note}</p>
          </>
        )}
        {input.kind === "insurance" && (
          <>
            <p>
              Assumes the full excess applies to each claim. Other costs and claim payouts are
              unknown.
            </p>
            <Amount label="Original cover" value={money(input.sumInsuredZar)} />
          </>
        )}
        {(input.kind === "credit" || input.kind === "home-loan") && (
          <>
            <p>
              Compared with the original {input.termMonths} months at the quoted rate. Your quote
              stays unchanged.
            </p>
            <Amount label="Borrowed" value={money(input.principalZar)} />
          </>
        )}
      </div>
      <div className="divide-y divide-line">
        {offers.map((offer, i) => {
          const medical = care?.[i],
            insurance = claims?.[i],
            loan = loans?.[i];
          const unavailable = !medical && !insurance && !loan;
          const catchText =
            loan?.next.finePrintCatch ??
            medical?.finePrintCatch ??
            insurance?.quote.finePrintCatch ??
            offer.finePrintCatch;
          return (
            <section key={offer.productId} className="grid gap-3 py-5">
              <h4 className="flex items-center gap-3 font-semibold">
                <ProviderTile name={offer.provider} size="sm" />
                <span>
                  {offer.provider}{" "}
                  <span className="font-normal text-ink-muted">· {offer.name}</span>
                </span>
              </h4>
              <p className="border-l-2 border-catch pl-3 text-catch">{catchText}</p>
              {unavailable && (
                <p>
                  This option can’t be priced here. Choose another scenario or request a fresh
                  comparison.
                </p>
              )}
              {medical && (
                <>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="relative grid size-24 place-items-center">
                      <svg
                        aria-hidden
                        viewBox="0 0 100 100"
                        className="absolute inset-0 -rotate-90 fill-none"
                        strokeWidth="10"
                      >
                        <circle cx="50" cy="50" r="44" className="stroke-accent" />
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          className="stroke-catch"
                          pathLength="100"
                          strokeDasharray={medical.outOfPocketSharePct + " 100"}
                        />
                      </svg>
                      <span className="figure font-semibold tabular-nums text-catch">
                        <span className="sr-only">Your share </span>
                        {medical.outOfPocketSharePct}%
                      </span>
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="text-catch">
                        You pay
                        <strong className="figure block text-2xl font-semibold tabular-nums">
                          {money(medical.outOfPocketZar)}
                        </strong>
                      </div>
                      <div className="text-accent">
                        Scheme pays
                        <strong className="figure block font-semibold tabular-nums">
                          {money(medical.medicalAidPaysZar)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {insurance && (
                <>
                  <Amount label="Excess per claim" value={money(insurance.quote.excessZar)} />
                  <Headline label="Cost for the year" value={insurance.year} />
                  <Split
                    first={insurance.excess}
                    second={insurance.quote.annualPremiumZar}
                    labels={["Total excess", "Annual premiums"]}
                  />
                  <Amount
                    label="Monthly premium"
                    value={money(insurance.quote.monthlyPremiumZar)}
                  />
                </>
              )}
              {loan && (
                <>
                  <Headline label="Per month" value={loan.next.monthlyTotalZar} />
                  {loan.next.withinBudget === false && (
                    <p className="text-catch">Above your monthly budget</p>
                  )}
                  {loan.next !== loan.base && (
                    <div className="grid gap-1 rounded-input bg-inset px-3 py-2">
                      <Amount label="Monthly change" value={change(loan.monthlyChange)} />
                      <Amount label="Overall change" value={change(loan.totalChange)} />
                      <Amount label="Original monthly" value={money(loan.base.monthlyTotalZar)} />
                      <Amount label="Original total" value={money(loan.base.totalRepayableZar)} />
                    </div>
                  )}
                  <Split
                    first={loan.next.totalCostZar}
                    second={
                      input.kind === "credit" || input.kind === "home-loan" ? input.principalZar : 0
                    }
                    labels={["Cost of credit", "Amount borrowed"]}
                  />
                  <Amount label="Total repayable" value={money(loan.next.totalRepayableZar)} />
                  <BalanceChart key={value} points={loan.next.balanceTrend} />
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center justify-between font-medium text-accent">
                      Payment breakdown <CaretDown aria-hidden />
                    </summary>
                    <Amount label="Annual interest rate" value={loan.next.annualRatePct + "%"} />
                    <Amount
                      label="Monthly instalment"
                      value={money(loan.next.monthlyInstalmentZar)}
                    />
                    {"monthlyServiceFeeZar" in loan.next ? (
                      <>
                        <Amount
                          label="Service fee per month"
                          value={money(loan.next.monthlyServiceFeeZar)}
                        />
                        <Amount
                          label="Credit life per month"
                          value={money(loan.next.monthlyCreditLifeZar)}
                        />
                        <Amount
                          label="Initiation fee once"
                          value={money(loan.next.initiationFeeZar)}
                        />
                      </>
                    ) : (
                      <Amount label="Monthly fee" value={money(loan.next.monthlyFeeZar)} />
                    )}
                  </details>
                </>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function Headline({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold">
      <span>{label}</span>
      <span className="figure text-2xl tracking-tight tabular-nums">{money(value)}</span>
    </div>
  );
}

export default function ScenarioExplorer({
  input,
  offers,
}: {
  input: InlineAdjustmentContext;
  offers: InlineOffer[];
}) {
  const scenarios = options(input);
  const views = buildComparableOptions(
    offers[0].category,
    offers.map((o) => o.productId),
  );
  const diff = compareViews(views);
  const fields =
    views.length === offers.length && views.length > 1 ? [...diff.differing, ...diff.shared] : [];
  const aliases: Record<string, string[]> = {
    excessZar: ["excess"],
    annualRatePct: ["interest", "interest rate"],
    monthlyFeeZar: ["monthly fee", "account fee"],
    serviceFeeZar: ["service fee"],
    maxTermMonths: ["longest term"],
    gpCoverPct: ["G P cover"],
    admissionCoverPct: ["hospital coverage"],
  };
  const choices = [
    ...scenarios,
    ...fields.map((row) => ({
      label: row.label,
      value: row.key,
      aliases: aliases[row.key],
    })),
  ];
  const initial = !scenarios.length
    ? (fields.find((row) => row.regulated) ?? fields[0])?.key
    : input.kind === "medical"
      ? "gp_visit"
      : input.kind === "insurance"
        ? "1"
        : "termMonths" in input
          ? String(input.termMonths)
          : choices[0]?.value;
  const [value, setValue] = useState(initial);
  const [revision, bump] = useState(0);
  if (!choices.length) return <p>These terms are unavailable. Request a fresh comparison.</p>;
  const selected = choices.find((c) => c.value === value) ?? choices[0];
  const field = fields.find((row) => row.key === selected.value);
  function manual(next: string) {
    bump((n) => n + 1);
    setValue(next);
  }
  return (
    <div data-scenario-explorer="" className="grid min-w-0 gap-3 text-body text-ink wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between">
        <span className="font-semibold">Scenario or term</span>
        <button
          type="button"
          disabled={selected.value === initial}
          className="inline-flex min-h-11 items-center gap-1 px-2 text-accent disabled:text-ink-muted"
          onClick={() => manual(initial)}
        >
          <ArrowCounterClockwise aria-hidden />
          Reset
        </button>
      </div>
      <Select
        label="Scenario or term"
        className="min-w-0 [&_button>span]:whitespace-normal"
        options={choices}
        value={selected.value}
        onChange={manual}
      />
      <ComparisonMic key={revision} choices={choices} choose={setValue} />
      <p className="sr-only" role="status">
        Showing {selected.label}
      </p>
      {field ? (
        <TermComparison key={field.key} rows={[field]} views={views} />
      ) : (
        <Results input={input} offers={offers} value={selected.value} />
      )}
    </div>
  );
}
