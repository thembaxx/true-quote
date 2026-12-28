"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useQuote } from "./quote-context";
import { quoteProducts, type QuoteKind } from "@/lib/quote-products";
import { checkQuote, quoteFields, amountText, type Entries } from "@/lib/engine/quote-check";
import { affinity, stratum } from "@/lib/data/published-cover";
import { savedQuoteKey } from "@/lib/saved-quotes";
import { toZar } from "@/lib/engine/money";

const guidance = {
  residual:
    "Use the fixed rate on your dealer quote. Include financed extras in the price. Enter zero where a charge, deposit or balloon does not apply.",
  settlements:
    "Use current settlement letters and a replacement quote. Include all monthly fees and insurance. Only use debts with level payments and no final lump sum.",
  benefit:
    "Exclude a spouse and up to five children under 18 from the extra count. Enter 0 for none.",
  plan: "Use ages at policy start. Medical aid is required.",
};
function seed(kind: QuoteKind, question: string): Entries {
  const entries: Entries = {};
  if (kind === "vehicle-finance") {
    const term = question.match(/\b(\d+)[ -]months?\b/i);
    const price = question.match(
      /\b(?:car (?:for |costs? |worth )?|price |vehicle for )R\s?(\d{1,3}(?:[ ,]\d{3})+|\d+)(?![\d.,]|[kKmM])/i,
    );
    if (term) entries.term = term[1];
    if (price) entries.price = price[1].replace(/[ ,]/g, "");
  }
  return entries;
}
const control =
  "min-h-11 w-full rounded-row border border-line-strong bg-page px-3 text-body tabular-nums text-ink";
type SavedInputs = { values: Entries; debts: number; run: string };
// Session history holds inputs, never rendered prices. Recompute on restore.
function restore(kind: QuoteKind, metadata: unknown) {
  const saved = (metadata as Partial<Record<QuoteKind, SavedInputs>> | undefined)?.[kind];
  if (!saved || typeof saved.run !== "string" || !/^[a-f0-9]{24}$/.test(saved.run)) return;
  try {
    return { ...saved, result: checkQuote(kind, saved.values, saved.debts) };
  } catch {
    return;
  }
}
export default function QuoteCheck({
  kind,
  question,
  metadata,
  onConfirm,
}: {
  kind: QuoteKind;
  question: string;
  metadata: unknown;
  onConfirm: (inputs: SavedInputs) => void;
}) {
  const product = quoteProducts[kind];
  const source =
    product.engine === "benefit" ? affinity : product.engine === "plan" ? stratum : null;
  const { saved, saveQuote, unsaveQuote } = useQuote();
  const [initial] = useState(() => restore(kind, metadata));
  const [run, setRun] = useState(initial?.run ?? "");
  const [values, setValues] = useState(() => initial?.values ?? seed(kind, question));
  const [debts, setDebts] = useState(initial?.debts ?? 2);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ReturnType<typeof checkQuote> | undefined>(initial?.result);
  const top = useRef<HTMLElement>(null);
  const fields = quoteFields(kind, debts);
  const debt = product.engine === "settlements";
  const focus = () =>
    requestAnimationFrame(() => {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: "start" });
    });
  return (
    <section
      ref={top}
      tabIndex={-1}
      aria-label={product.label}
      className="flex min-w-0 max-w-2xl scroll-mt-24 flex-col gap-4 text-body text-ink outline-none"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{product.label}</h2>
        {result && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setResult(undefined);
              focus();
            }}
          >
            Edit details
          </Button>
        )}
      </header>
      {source ? (
        <div>
          <p className="text-catch">{source.condition}</p>
          <div className="flex flex-wrap gap-x-4">
            <a
              className="inline-flex min-h-11 items-center underline underline-offset-4"
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              {source.provider} · {source.version} rates
            </a>
            {result && source === stratum && (
              <a
                className="inline-flex min-h-11 items-center underline underline-offset-4"
                href={stratum.benefits}
                target="_blank"
                rel="noreferrer"
              >
                Benefit limits (PDF)
              </a>
            )}
          </div>
          {result && (
            <p className="text-ink-muted">
              Published snapshot. Confirm current terms before applying.
            </p>
          )}
        </div>
      ) : (
        <p className="text-catch">
          Calculated from your figures only. No lender rates or approval assumed.
        </p>
      )}
      {!result ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              const checked = checkQuote(kind, values, debts);
              const id = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
              setRun(id);
              onConfirm({
                values: Object.fromEntries(fields.map((f) => [f.key, values[f.key]])),
                debts,
                run: id,
              });
              setResult(checked);
              setError("");
              focus();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Check the figures and try again.");
            }
          }}
        >
          <p>{guidance[product.engine]}</p>
          <div
            className={
              source
                ? "grid min-w-0 grid-cols-2 gap-3"
                : "grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2"
            }
          >
            {fields.map((field, i) => {
              const heading =
                debt && i % 3 === 0 && i < debts * 3
                  ? "Debt " + (1 + i / 3)
                  : debt && i === debts * 3
                    ? "Replacement quote"
                    : null;
              const props = {
                name: field.key,
                required: true,
                className: control,
                value: values[field.key] ?? "",
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                  setValues({ ...values, [field.key]: event.target.value });
                  setError("");
                },
              };
              return (
                <div key={field.key} className="contents">
                  {heading && (
                    <div className="col-span-full flex flex-wrap items-center gap-2">
                      {i === debts * 3 && (
                        <div className="flex w-full flex-wrap gap-2">
                          {debts < 12 && (
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => {
                                setDebts(debts + 1);
                                setError("");
                              }}
                            >
                              Add another debt
                            </Button>
                          )}
                          {debts > 2 && (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setDebts(debts - 1);
                                setError("");
                              }}
                            >
                              Remove last debt
                            </Button>
                          )}
                        </div>
                      )}
                      <h3 className="font-semibold">{heading}</h3>
                    </div>
                  )}
                  <label className="flex min-w-0 flex-col justify-end gap-1">
                    {field.label}
                    {field.options ? (
                      <select {...props}>
                        <option value="">Choose cover</option>
                        {field.options.map((option, j) => (
                          <option key={option} value={j}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        {...props}
                        autoComplete="off"
                        inputMode={field.integer ? "numeric" : "decimal"}
                      />
                    )}
                  </label>
                </div>
              );
            })}
          </div>
          {error && (
            <p role="alert" className="text-catch">
              {error}
            </p>
          )}
          <Button type="submit" className="self-start">
            {source ? "Compare premiums" : "Check my figures"}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4" aria-live="polite">
          <p>{result.note}</p>
          {result.rows.map((row, index) => {
            const provider = source?.provider ?? "Your figures";
            const name = source
              ? row.name + " · " + source.version
              : product.label + " · " + row.name + " · " + values.term + " months";
            // The share-safe key identifies this calculation, never the applicant’s inputs.
            const productId = ["check", kind, run + "-" + row.basis, index, row.primary.cents].join(
              ".",
            );
            const key = savedQuoteKey({ productId, category: product.category });
            const kept = saved.some((q) => savedQuoteKey(q) === key);
            return (
              <article
                key={row.name}
                className="flex min-w-0 flex-col gap-3 border-t border-line pt-4"
              >
                <h3 className="font-semibold">{row.name}</h3>
                {!source && <p className="text-catch">{row.condition}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p>
                    <strong className="text-xl tabular-nums">{amountText(row.primary)}</strong> /
                    month
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-pressed={kept}
                    onClick={() =>
                      kept
                        ? unsaveQuote(key)
                        : saveQuote({
                            productId,
                            category: product.category,
                            provider,
                            name,
                            monthlyZar: toZar(row.primary.cents),
                            finePrintCatch: row.condition,
                          })
                    }
                  >
                    {kept ? "Saved" : "Save"}
                  </Button>
                </div>
                <dl className="flex flex-col gap-2">
                  {row.facts.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="min-w-0 text-ink-muted">{label}</dt>
                      <dd className="max-w-[58%] text-right tabular-nums">{amountText(value)}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
