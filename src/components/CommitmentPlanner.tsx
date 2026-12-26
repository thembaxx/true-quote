"use client";
import { useState } from "react";
import { combinations, type Commitment } from "@/lib/commitments";
import { productLabel } from "@/lib/categories";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { readRand } from "@/lib/entry-values";
import { dispatchFillIntent } from "@/lib/refine-event";
import { useReading } from "./ReadingPreferences";
import { Checkbox } from "./ui/Checkbox";
import { OfferName } from "./ui/OfferName";
const input =
  "block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2 text-body tabular-nums";
const button = "min-h-11 text-left font-semibold text-accent hover:underline";
export function CommitmentPlanner({
  items,
  close,
  pin,
}: {
  items: Commitment[];
  close: () => void;
  pin: () => void;
}) {
  const [amounts, set] = useState(["", "0", "0"]);
  const [exclude, ignore] = useState<string[]>([]);
  const [selected, choose] = useState("");
  const [confirmed, confirm] = useState("");
  const { copy } = useReading();
  const active = items.filter((c) => !exclude.includes(c.id));
  const scope = JSON.stringify(active.map((c) => c.id));
  const groups = Array.from(
    new Set(active.map((c) => productLabel(c.offer.category, c.offer.productId))),
  );
  const [budget, other, reserve] = amounts.map((v) => readRand(v) ?? -1);
  const rows = combinations(active, budget, other, reserve);
  const current = rows.find((r) => JSON.stringify(r.set.map((c) => c.id)) === selected) ?? rows[0];
  if (!items.length)
    return (
      <div>
        <p>Pin offers from one or more answers to compare their monthly payments together.</p>
        <button className={button} type="button" onClick={pin}>
          Choose offers
        </button>
      </div>
    );
  return (
    <section aria-label="Household planner" className="space-y-3">
      <p className="text-catch">
        Check for overlapping cover, fees already included and different terms. This is a monthly
        snapshot. Claims, rate changes and once-off costs are excluded.
      </p>
      <p>
        Each combination includes one offer per product group. Offers in the same group are
        alternatives. Leave out any payments already counted below.
      </p>
      {items.map(({ id, offer: o }) => (
        <label key={id} className="flex min-h-11 items-start gap-2 border-t border-line py-2">
          <Checkbox
            className="mt-1"
            checked={!exclude.includes(id)}
            onCheckedChange={(checked) => {
              confirm("");
              ignore(checked ? exclude.filter((x) => x !== id) : [...exclude, id]);
            }}
          />
          <span>
            <OfferName provider={o.provider} name={o.name} />
            <span className="block text-catch">{o.finePrintCatch}</span>
            <span className="block tabular-nums">{formatZar(o.monthlyZar)}</span>
          </span>
        </label>
      ))}
      <button type="button" className={button} onClick={pin}>
        Change pinned offers
      </button>
      <p>{groups.join(" + ") || "Select at least one payment."}</p>
      {amounts.map((v, i) => (
        <label key={i} className="block">
          {[copy.budget, copy.other, copy.reserve][i]} (R)
          <input
            className={input}
            inputMode="decimal"
            value={v}
            aria-invalid={!!v && readRand(v) === null}
            onChange={(e) => set(amounts.map((n, j) => (i === j ? e.target.value : n)))}
          />
        </label>
      ))}
      <label className="flex min-h-11 items-center gap-2">
        <Checkbox
          checked={confirmed === scope}
          onCheckedChange={(checked) => confirm(checked ? scope : "")}
        />
        I checked that these payments can apply in the same month.
      </label>
      {confirmed === scope &&
        (!current ? (
          <p role="status">
            Select offers and enter all three amounts. Use zero where appropriate.
          </p>
        ) : (
          <>
            <p role="status" className="text-body font-semibold tabular-nums">
              {formatZar(Math.abs(current.left))} {current.left < 0 ? copy.over : copy.left}
            </p>
            <p>
              {formatZar(current.payments)} in payments, {formatZar(other)} other costs,{" "}
              {formatZar(reserve)} reserve, {formatZar(current.total)} needed this month.
            </p>
            <div className="flex h-3 overflow-hidden rounded-full bg-inset" aria-hidden>
              {[...current.set.map((c) => c.offer.monthlyZar), other, reserve].map((n, i) => (
                <div
                  key={i}
                  className={
                    (i % 2 ? "bg-ink" : "bg-accent-fill") +
                    " border-r border-shell motion-safe:transition-[width]"
                  }
                  style={{ width: (n / Math.max(0.01, budget, current.total)) * 100 + "%" }}
                />
              ))}
            </div>
            <h3 className="font-semibold">
              {rows.length} monthly {rows.length === 1 ? "combination" : "combinations"}
            </h3>
            {rows.map((r) => {
              const id = JSON.stringify(r.set.map((c) => c.id));
              const diff = toZar(toCents(r.total) - toCents(current.total));
              return (
                <button
                  key={id}
                  type="button"
                  className="block min-h-11 w-full border-t border-line py-3 text-left aria-pressed:bg-inset"
                  aria-pressed={current === r}
                  onClick={() => choose(id)}
                >
                  {r.set.map((c) => (
                    <span className="block" key={c.id}>
                      {c.offer.name}
                      <span className="ml-2 tabular-nums">{formatZar(c.offer.monthlyZar)}</span>
                    </span>
                  ))}
                  <strong>
                    <span className="block">{formatZar(r.total)}</span>
                    {current === r
                      ? "Selected"
                      : diff === 0
                        ? "Equal"
                        : formatZar(Math.abs(diff)) + (diff < 0 ? " less" : " more")}
                  </strong>
                </button>
              );
            })}
            <button
              className={button}
              type="button"
              onClick={() => {
                close();
                requestAnimationFrame(() =>
                  dispatchFillIntent(
                    "Check these monthly commitments together for overlapping costs and missing charges. " +
                      current.set.map((c) => c.offer.provider + " " + c.offer.name).join(", ") +
                      ". Monthly budget " +
                      formatZar(budget) +
                      ", other costs " +
                      formatZar(other) +
                      " and reserve " +
                      formatZar(reserve) +
                      ".",
                    true,
                  ),
                );
              }}
            >
              Review this combination in chat
            </button>
          </>
        ))}
    </section>
  );
}
