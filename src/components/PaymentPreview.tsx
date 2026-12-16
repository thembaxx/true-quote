"use client";
import { useState } from "react";
import { paymentPreview } from "@/lib/payment-preview";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar, toCents } from "@/lib/engine/money";
import { readRand } from "@/lib/entry-values";
const control =
  "block w-full min-h-11 rounded-input border border-line-strong bg-shell px-2 tabular-nums";
const summary = "min-h-11 cursor-pointer py-2 text-accent";
export function PaymentPreview({
  offer: o,
  months,
  expanded,
}: {
  offer: InlineOffer;
  months?: number;
  expanded?: boolean;
}) {
  const [extra, set] = useState("0");
  const [shift, change] = useState(0);
  const [index, select] = useState(0);
  const [first, date] = useState("");
  if (o.category === "medical") {
    const { annualPremiumZar: p, annualShortfallZar: g, annualTotalZar: t } = o;
    if (
      p === undefined ||
      g === undefined ||
      t === undefined ||
      p < 0 ||
      g < 0 ||
      toCents(p) + toCents(g) !== toCents(t)
    )
      return expanded ? (
        <p>
          The annual contributions and shortfall cannot be reconciled here. Check the original
          terms.
        </p>
      ) : null;
    return (
      <details open={expanded}>
        <summary className={summary}>Annual cost breakdown</summary>
        <p>Expected out-of-pocket costs depend on usage. Check exclusions separately.</p>
        <div aria-hidden className="my-2 flex h-3 overflow-hidden rounded-full bg-catch">
          <span className="bg-accent-fill" style={{ width: (p / Math.max(t, 0.01)) * 100 + "%" }} />
        </div>
        <p>
          {formatZar(p)} contributions + {formatZar(g)} expected shortfall = {formatZar(t)}{" "}
          estimated annual total.
        </p>
      </details>
    );
  }
  if (!months || !paymentPreview(o, months, 0, 0))
    return expanded ? (
      <p>
        {o.category === "credit"
          ? "A verified loan term and matching fee schedule are needed for a payment calendar. Check the original loan details."
          : "Check the excess and exclusions before adding any claim costs."}
      </p>
    ) : null;
  const plan = paymentPreview(o, months, readRand(extra) ?? -1, shift);
  const row = plan?.schedule[Math.min(index, plan.schedule.length - 1)];
  const start = first ? new Date(first + "-01T00:00:00Z") : null;
  if (start && row) start.setUTCMonth(start.getUTCMonth() + row.month - 1);
  return (
    <details open={expanded}>
      <summary className={summary}>Payment calendar and stress test</summary>
      <div className="space-y-3">
        <p className="text-catch">
          Preview only. Assumes a constant rate, unchanged monthly charges and extra payments
          reducing the balance immediately. Confirm early settlement terms with the lender.
        </p>
        <label className="block">
          Extra each month (R)
          <input
            inputMode="decimal"
            className={control}
            value={extra}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label className="block">
          Rate change · {shift} percentage points
          <input
            type="range"
            className="block min-h-11 w-full accent-accent"
            min={-5}
            max={5}
            step={0.25}
            value={shift}
            onChange={(e) => change(e.target.valueAsNumber)}
          />
        </label>
        <label className="block">
          First payment month (optional)
          <input
            className={control}
            type="month"
            value={first}
            onChange={(e) => date(e.target.value)}
          />
        </label>
        {plan && row ? (
          <>
            <p role="status">
              At {Number(plan.rate.toFixed(4))}% a year · {plan.schedule.length} payments ·{" "}
              {formatZar(plan.total)} total including {formatZar(plan.upfront)} once off.{" "}
              {plan.difference === 0
                ? "Same total as the quote."
                : formatZar(Math.abs(plan.difference)) +
                  (plan.difference > 0 ? " more" : " less") +
                  " than the quote."}
            </p>
            <label className="block">
              Payment {row.month}{" "}
              {start && Number.isFinite(start.getTime())
                ? start.toLocaleDateString("en-ZA", {
                    year: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  })
                : ""}
              <input
                type="range"
                className="block min-h-11 w-full accent-accent"
                min={1}
                max={plan.schedule.length}
                value={row.month}
                onChange={(e) => select(e.target.valueAsNumber - 1)}
              />
            </label>
            <dl className="divide-y divide-line tabular-nums">
              {Object.entries({
                "Balance repaid": row.principal,
                Interest: row.interest,
                "Recurring charges": plan.fees,
                "Payment total": row.paid,
                "Remaining balance": row.balance,
              }).map(([label, value]) => (
                <div key={label} className="flex flex-wrap justify-between py-2">
                  <dt>{label}</dt>
                  <dd>{formatZar(value)}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              className={summary}
              onClick={() => {
                set("0");
                change(0);
                select(0);
                date("");
              }}
            >
              Reset projection
            </button>
          </>
        ) : (
          <p role="alert">Check the amount and rate. The adjusted rate must be non-negative.</p>
        )}
      </div>
    </details>
  );
}
