"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Check, Copy } from "@phosphor-icons/react";
import { BET_WHATSAPP } from "@/lib/bets";
import { CatchText } from "@/components/ui/CatchText";
import { Button } from "@/components/ui/Button";
import { Figure } from "@/components/ui/Figure";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { formatZar, toZar } from "@/lib/engine/money";
import { formatRateDate } from "@/lib/rate-facts";
import {
  buildRenewalWhatsAppUrl,
  renewalCheck,
  renewalHouseholdLabel,
  renewalShareText,
  RENEWAL_MAX_ADULTS,
  RENEWAL_MAX_CHILDREN,
  type RenewalOutcome,
} from "@/lib/renewal-check";

const NOT_IN_TABLES = "__not-in-tables";
const fieldLabel = "block text-callout font-medium text-ink";
const panel = "rounded-card border border-line bg-shell px-4 py-4 sm:px-5";

/**
 * Reads a rand amount as people actually type it: "5200", "R5 200",
 * "R5,200" (thousands comma), "5200,50" (decimal comma), "5 200.50".
 * Returns null rather than guessing when the text is not a valid amount.
 */
function parseRand(text: string): number | null {
  const cleaned = text.replace(/[Rr\s\u00a0\u202f]/g, "");
  if (!/^\d[\d.,]*$/.test(cleaned)) return null;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized: string;
  if (lastComma !== -1 && lastDot !== -1) {
    // Both separators present: the rightmost one is the decimal mark.
    normalized =
      lastComma > lastDot
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
  } else if (lastComma !== -1) {
    const parts = cleaned.split(",");
    const tail = parts[parts.length - 1] ?? "";
    // "5,200" and "1,250,000" are grouping; "5200,50" is a decimal comma.
    normalized = parts.length === 2 && tail.length !== 3 ? `${parts[0]}.${tail}` : parts.join("");
  } else {
    normalized = cleaned;
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function changeWords(monthlyZar: number, annualZar: number): string {
  if (monthlyZar === 0) return "No change against what you pay now.";
  const up = monthlyZar > 0;
  const month = formatZar(Math.abs(monthlyZar));
  const year = formatZar(Math.abs(annualZar));
  return `${up ? "Up" : "Down"} ${month} a month, ${up ? "up" : "down"} ${year} a year.`;
}

function alternativeDelta(cents: number): string {
  if (cents === 0) return "the same as what you pay now";
  return `${cents > 0 ? "up" : "down"} ${formatZar(toZar(Math.abs(cents)))} a month against what you pay now`;
}

export function RenewalCheck() {
  const headingId = useId();
  const [planChoice, setPlanChoice] = useState("");
  const [adults, setAdults] = useState("1");
  const [children, setChildren] = useState("0");
  const [premium, setPremium] = useState("");
  const [result, setResult] = useState<RenewalOutcome | null>(null);
  const [origin, setOrigin] = useState("");
  const [notice, setNotice] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  function edited() {
    setResult(null);
    setNotice("");
  }

  function check() {
    setNotice("");
    if (!planChoice) {
      setResult({
        status: "invalid",
        message: "Choose your current plan from the list, or say it is not in these tables.",
      });
      return;
    }
    const amount = parseRand(premium);
    if (amount === null) {
      setResult({
        status: "invalid",
        message: "Enter the monthly amount you pay now in rand, for example 5200.",
      });
      return;
    }
    const outcome = renewalCheck({
      planId: planChoice === NOT_IN_TABLES ? null : planChoice,
      currentMonthlyZar: amount,
      adults: Number(adults),
      children: Number(children),
    });
    setOrigin(typeof window === "undefined" ? "" : window.location.origin);
    setResult(outcome);
  }

  async function copyShareText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied. Paste it into a message.");
    } catch {
      setNotice("Copying failed. Select the text from the box below instead.");
    }
  }

  const shareText = result ? renewalShareText(result) : "";
  const shareable = result?.status === "priced" || result?.status === "not-in-tables";
  const steps = [
    { label: "Current plan", done: Boolean(planChoice) },
    { label: "Who is covered", done: true },
    { label: "What you pay now", done: parseRand(premium) !== null },
  ];

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        <ol
          aria-label="Renewal check steps"
          className="flex flex-wrap gap-2 text-caption text-ink-muted"
        >
          {steps.map((step, index) => (
            <li
              key={step.label}
              data-step-done={step.done ? "true" : undefined}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 ${
                step.done ? "border-transparent bg-inset text-ink" : "border-line"
              }`}
            >
              <span
                aria-hidden
                className="grid size-4 place-items-center rounded-full text-micro font-semibold"
              >
                {step.done ? <Check className="size-3.5" weight="bold" /> : index + 1}
              </span>
              {step.label}
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Your current medical plan</span>
          <Select
            label="Your current medical plan"
            value={planChoice || undefined}
            onChange={(value) => {
              edited();
              setPlanChoice(value);
            }}
            options={[
              ...MEDICAL_PLANS.map((plan) => ({
                value: plan.id,
                label: `${plan.scheme} ${plan.plan}`,
              })),
              { value: NOT_IN_TABLES, label: "My plan is not in these tables" },
            ]}
            placeholder="Choose your plan"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Adults on the policy</span>
            <Select
              label="Adults on the policy"
              value={adults}
              onChange={(value) => {
                edited();
                setAdults(value);
              }}
              options={Array.from({ length: RENEWAL_MAX_ADULTS }, (_, index) => index + 1).map(
                (count) => ({
                  value: String(count),
                  label: count === 1 ? "1 adult (just me)" : `${count} adults`,
                }),
              )}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={fieldLabel}>Child dependants</span>
            <Select
              label="Child dependants"
              value={children}
              onChange={(value) => {
                edited();
                setChildren(value);
              }}
              options={Array.from({ length: RENEWAL_MAX_CHILDREN + 1 }, (_, index) => index).map(
                (count) => ({
                  value: String(count),
                  label:
                    count === 0 ? "No children" : count === 1 ? "1 child" : `${count} children`,
                }),
              )}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel} htmlFor={headingId + "-premium"}>
            What you pay now a month (R)
          </label>
          <Input
            id={headingId + "-premium"}
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="For example 5200 or R5 200"
            value={premium}
            onChange={(event) => {
              edited();
              setPremium(event.target.value);
            }}
          />
          <p className="text-footnote text-ink-muted">
            Use the figure on your renewal letter or latest statement. Type it with or without a
            comma: 5200, R5 200 and R5,200 all work. Nothing is uploaded or saved.
          </p>
        </div>

        <div>
          <Button type="submit" size="md">
            Check my renewal
          </Button>
        </div>
      </form>

      <section
        aria-live="polite"
        aria-labelledby={headingId + "-result"}
        className="flex flex-col gap-5"
      >
        {result?.status === "invalid" && (
          <p className={panel} role="alert">
            {result.message}
          </p>
        )}
        {result?.status === "stale" && (
          <p className={panel} role="alert">
            {result.message}
          </p>
        )}

        {result?.status === "priced" && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2
                id={headingId + "-result"}
                className="text-balance text-title-2 font-semibold text-ink"
              >
                {result.plan.scheme} {result.plan.plan} in 2027
              </h2>
              <div className={panel}>
                <p className="text-caption font-semibold uppercase text-warn">The catch</p>
                <p className="mt-1 text-body text-ink">
                  <CatchText text={result.plan.finePrintCatch} />
                </p>
              </div>
            </div>

            <dl className="flex flex-col gap-3 text-body">
              <div className="flex flex-col gap-0.5">
                <dt className="text-callout text-ink-muted">
                  2027 monthly contribution for{" "}
                  {renewalHouseholdLabel(result.adults, result.children)}
                </dt>
                <dd className="flex flex-wrap items-baseline gap-x-2">
                  <Figure value={formatZar(result.nextMonthlyZar)} size="figure" announce={false} />
                  <span className="text-footnote text-ink-muted">a month in 2027</span>
                </dd>
                <dd className="text-callout text-ink-muted">
                  {formatZar(result.nextAnnualZar)} over twelve months at this table
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-callout text-ink-muted">Against what you pay now</dt>
                <dd className="text-body text-ink">
                  You said {formatZar(result.currentMonthlyZar)} a month.{" "}
                  {changeWords(result.changeMonthlyZar, result.changeAnnualZar)}
                </dd>
              </div>
            </dl>

            <p className={panel + " text-callout text-ink-muted"}>
              Published 2027 table: {result.plan.rateCardVersion}, effective{" "}
              {formatRateDate(result.plan.effectiveFrom)}.{" "}
              <a
                href={result.plan.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Open the scheme table (opens in a new tab)
              </a>
              .
            </p>

            <div className={panel + " flex flex-col gap-1.5"}>
              <h3 className="text-callout font-semibold text-ink">Before you switch</h3>
              <p className="text-body text-ink-muted">
                These tables start on 1 January 2027. The desk holds no sourced switch cut-off date
                for your scheme, so it is not stated here: ask the scheme for the cut-off, waiting
                periods and late-joiner position before you move.
              </p>
            </div>

            {result.questions.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <h3 className="text-callout font-semibold text-ink">Ask the scheme</h3>
                <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink-muted">
                  {result.questions.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <h3 className="text-callout font-semibold text-ink">
                Other plans in these published tables
              </h3>
              <p className="text-body text-ink-muted">
                Same household, {renewalHouseholdLabel(result.adults, result.children)}. These are
                table figures, not recommendations, and the catch leads each one.
              </p>
              <ul className="flex flex-col gap-3">
                {result.alternatives.map((alt) => (
                  <li key={alt.planId} className={panel}>
                    <h4 className="text-body font-semibold text-ink">
                      {alt.scheme} {alt.plan}
                    </h4>
                    <p className="mt-1 text-body text-ink">
                      {formatZar(alt.monthlyZar)} a month in 2027,{" "}
                      {alternativeDelta(alt.monthlyChangeCents)}.
                    </p>
                    <p className="mt-1 text-body text-ink-muted">
                      The catch: <CatchText text={alt.finePrintCatch} />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {result?.status === "not-in-tables" && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2
                id={headingId + "-result"}
                className="text-balance text-title-2 font-semibold text-ink"
              >
                Your plan is not in these tables
              </h2>
              <p className={panel + " text-body text-ink"}>
                So the desk cannot state the 2027 increase for your plan. You said you pay{" "}
                {formatZar(result.currentMonthlyZar)} a month for{" "}
                {renewalHouseholdLabel(result.adults, result.children)}. What it can do is show the
                published 2027 tables it holds for the same household.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-callout font-semibold text-ink">
                Published 2027 tables for this household
              </h3>
              <p className="text-body text-ink-muted">
                These are table figures, not recommendations, and the catch leads each one.
              </p>
              <ul className="flex flex-col gap-3">
                {result.alternatives.map((alt) => (
                  <li key={alt.planId} className={panel}>
                    <h4 className="text-body font-semibold text-ink">
                      {alt.scheme} {alt.plan}
                    </h4>
                    <p className="mt-1 text-body text-ink">
                      {formatZar(alt.monthlyZar)} a month in 2027,{" "}
                      {alternativeDelta(alt.monthlyChangeCents)}.
                    </p>
                    <p className="mt-1 text-body text-ink-muted">
                      The catch: <CatchText text={alt.finePrintCatch} />
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-callout font-semibold text-ink">Ask the scheme</h3>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink-muted">
                {result.questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {shareable && shareText && (
          <div className="flex flex-col gap-3">
            <h3 className="text-callout font-semibold text-ink">Take it to your partner</h3>
            <p className="text-body text-ink-muted">
              The switch pack carries this check only. No account and no phone number.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                icon={
                  notice.startsWith("Copied") ? (
                    <Check aria-hidden className="size-4" />
                  ) : (
                    <Copy aria-hidden className="size-4" />
                  )
                }
                onClick={() => void copyShareText(shareText)}
              >
                {notice.startsWith("Copied") ? "Copied" : "Copy switch pack"}
              </Button>
              <button
                type="button"
                aria-expanded={showPreview}
                onClick={() => setShowPreview((open) => !open)}
                className="inline-flex min-h-11 items-center rounded-control px-2 text-footnote font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {showPreview ? "Hide switch pack preview" : "Preview switch pack"}
              </button>
              {BET_WHATSAPP && origin && (
                <a
                  href={buildRenewalWhatsAppUrl(shareText, origin)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-footnote font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Share on WhatsApp
                </a>
              )}
            </div>
            <p role="status" className="text-footnote text-ink-muted">
              {notice}
            </p>
            {showPreview && (
              <pre
                aria-label="Switch pack text"
                tabIndex={0}
                className="max-h-64 overflow-auto whitespace-pre-wrap rounded-row border border-line bg-inset px-3 py-2.5 text-callout text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {shareText}
              </pre>
            )}
          </div>
        )}

        {result && (
          <p className="text-callout">
            <Link
              href="/limits"
              className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              What these tables cannot answer yet
            </Link>
            .
          </p>
        )}
      </section>
    </div>
  );
}

export default RenewalCheck;
