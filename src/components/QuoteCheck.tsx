"use client";
import { INSURANCE_PRODUCTS, productsForText } from "@/lib/products";
import { useId, useRef, useState } from "react";
import { Sheet } from "./ui/Sheet";
import { CostView, CostFigure, type CostPeriod } from "./ui/CostView";
import { Button } from "@/components/ui/Button";
import { useQuote } from "./quote-context";
import { quoteProducts, type QuoteKind } from "@/lib/quote-products";
import {
  parseQuoteField,
  checkQuote,
  quoteFields,
  amountText,
  type Entries,
} from "@/lib/engine/quote-check";

import { savedQuoteKey } from "@/lib/saved-quotes";
import { toZar } from "@/lib/engine/money";

const guidance = {
  policy:
    "Copy the cover and premium from each insurer quote. Include fees in the premium. Compare the same type of claim and include all applicable excesses.",
  mortgage:
    "Use the loan after your deposit, before initiation fees. Enter the quoted annual rate and monthly insurance, or zero to exclude cover.",
  agreement:
    "Use the net amount received and your quoted annual rate. Enter zero only for charges you know do not apply.",
  statement:
    "Use your current statement rate and recurring fees. Assume no new spending and the same payment each month.",
  residual:
    "Use the fixed rate on your dealer quote. Include financed extras in the price. Enter zero where a charge, deposit or balloon does not apply.",
  settlements:
    "Use current settlement letters and a replacement quote. Include all monthly fees and insurance. Only use debts with level payments and no final lump sum.",
  benefit:
    "Exclude a spouse and up to five children under 18 from the extra count. Enter 0 for none.",
  plan: "Use ages at policy start. Count everyone except the policyholder as dependants. Enter 0 for individual cover.",
};
function seed(kind: QuoteKind, question: string): Entries {
  if (kind === "gap-cover") return { edition: "1" };
  if (kind === "funeral-cover") return { tier: "0" };
  const entries: Entries = {};
  if (kind === "insurance-quote") {
    const product = productsForText(question).find((p) => p.insuranceProduct)?.insuranceProduct;
    if (product) entries.product = String(INSURANCE_PRODUCTS.indexOf(product));
    entries.compare = /\b(?:two|2|both)\b.*\bquotes?\b/i.test(question) ? "1" : "0";
    if (product === "phone") entries.schedule = /ackermans/i.test(question) ? "1" : "0";
  }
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
  const published = product.source === "published";
  const { saved, saveQuote, unsaveQuote } = useQuote();
  const [initial] = useState(() => restore(kind, metadata));
  const [run, setRun] = useState(initial?.run ?? "");
  const [values, setValues] = useState<Entries>(() =>
    initial
      ? {
          ...(kind === "gap-cover"
            ? { edition: "0" }
            : kind === "funeral-cover"
              ? { tier: "0" }
              : {}),
          ...initial.values,
        }
      : seed(kind, question),
  );
  const [debts, setDebts] = useState(initial?.debts ?? 2);
  const [period, setPeriod] = useState<CostPeriod>("monthly");
  const [breakdown, setBreakdown] = useState<number | null>(null);
  const formId = useId();
  const [messages, setMessages] = useState<Entries>({});
  const [error, setError] = useState("");
  const [result, setResult] = useState<ReturnType<typeof checkQuote> | undefined>(initial?.result);
  const top = useRef<HTMLElement>(null);
  const fields = quoteFields(kind, debts, values);
  const policy = product.engine === "policy";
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
            className="min-h-11"
            onClick={() => {
              setResult(undefined);
              setPeriod("monthly");
              setBreakdown(null);
              focus();
            }}
          >
            Edit details
          </Button>
        )}
      </header>
      {policy && result ? null : policy ? (
        <p className="text-catch">
          {values.product === "4" && values.schedule === "1"
            ? "For account holders buying a new phone at Ackermans. A penalty may apply in the first 90 days."
            : "Insurers set the premium. Use your written quotes, without personal details."}
        </p>
      ) : published ? (
        !result && (
          <p className="text-catch">
            {kind === "gap-cover"
              ? "Medical aid is required. Waiting periods and exclusions vary by plan."
              : "Natural death has a six-month wait. Child benefits depend on age."}
          </p>
        )
      ) : (
        <p className="text-catch">
          Calculated from your figures only. No lender rates or approval assumed.
        </p>
      )}
      {!result ? (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            const issues: Entries = {};
            for (const field of fields) {
              try {
                parseQuoteField(field, values[field.key]);
              } catch (e) {
                issues[field.key] = e instanceof Error ? e.message : "Check this value.";
              }
            }
            setMessages(issues);
            const first = fields.find((f) => issues[f.key]);
            if (first) {
              const control = event.currentTarget.elements.namedItem(first.key);
              if (control instanceof HTMLElement) control.focus();
              return;
            }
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
          <p>
            {policy && values.product === "4" && values.schedule === "1"
              ? "Enter the original in-store price in whole rand. Cover is limited to the published bands."
              : policy && values.product === "3"
                ? "Use the insured benefit and total premium from each written quote. Include policy fees and compare the same term."
                : values.edition === "0"
                  ? "Use the oldest member’s age at policy start."
                  : guidance[product.engine]}
          </p>
          <div
            className={
              published
                ? "grid min-w-0 grid-cols-2 gap-3"
                : "grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2"
            }
          >
            {fields.map((field, i) => {
              const heading =
                policy && field.key.startsWith("cover")
                  ? "Quote " + field.key.slice(-1)
                  : debt && i % 3 === 0 && i < debts * 3
                    ? "Debt " + (1 + i / 3)
                    : debt && i === debts * 3
                      ? "Replacement quote"
                      : null;
              const message = messages[field.key];
              const errorId = formId + "-" + field.key;
              const props = {
                "aria-invalid": message ? true : undefined,
                "aria-describedby": message ? errorId : undefined,
                onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
                  try {
                    parseQuoteField(field, event.currentTarget.value);
                  } catch (e) {
                    const text = e instanceof Error ? e.message : "Check this value.";
                    setMessages((current) => ({ ...current, [field.key]: text }));
                  }
                },
                name: field.key,
                required: true,
                className: control,
                value: values[field.key] ?? "",
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                  const value = event.target.value;
                  setMessages((current) => (field.options ? {} : { ...current, [field.key]: "" }));
                  if (policy && field.key === "product")
                    setValues({ product: value, compare: "0", schedule: "0" });
                  else setValues({ ...values, [field.key]: value });
                  setError("");
                },
              };
              return (
                <div key={field.key} className="contents">
                  {heading && (
                    <div className="col-span-full flex flex-wrap items-center gap-2">
                      {debt && i === debts * 3 && (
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
                  <div className="min-w-0">
                    <label className="flex min-w-0 flex-col gap-1">
                      {field.label}
                      {field.options ? (
                        <select {...props}>
                          <option value="">
                            {policy
                              ? "Choose an option"
                              : field.key === "financed"
                                ? "Choose payment method"
                                : "Choose cover"}
                          </option>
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
                    {message && (
                      <p id={errorId} role="alert" className="mt-1 text-body text-catch">
                        {message}
                      </p>
                    )}
                  </div>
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
            {published ? "Compare premiums" : "Check my figures"}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-4" aria-live="polite">
          <p>{result.note}</p>
          {policy && (
            <CostView
              value={period}
              onChange={setPeriod}
              claims={result.rows.every((row) => !!row.withClaim)}
            />
          )}
          {result.rows.map((row, index) => {
            const source = row.source;
            const provider = source?.provider ?? "Your figures";
            const name = source
              ? row.name + " · " + source.version
              : row.name + (values.term ? " · " + values.term + " months" : "");
            // The share-safe key identifies this calculation, never the applicant’s inputs.
            const productId = [
              "check",
              kind,
              run + "-" + row.basis.toLowerCase(),
              index,
              row.primary.cents,
            ].join(".");
            const key = savedQuoteKey({ productId, category: product.category });
            const kept = saved.some((q) => savedQuoteKey(q) === key);
            const facts = (
              <dl className="divide-y divide-line tabular-nums">
                {row.facts.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
                  >
                    <dt className="min-w-0 text-ink-muted">{label}</dt>
                    <dd className="max-w-[58%] text-right tabular-nums">{amountText(value)}</dd>
                  </div>
                ))}
              </dl>
            );
            return (
              <article
                key={provider + row.name}
                className="flex min-w-0 flex-col gap-3 border-t border-line pt-4"
              >
                <h3 className="font-semibold">
                  {source && provider + " · "}
                  {row.name}
                </h3>
                {row.insured && (
                  <p className="flex flex-wrap items-baseline justify-between gap-2 text-ink-muted">
                    {row.insured[0]}
                    <span className="tabular-nums">{amountText(row.insured[1])}</span>
                  </p>
                )}
                <p className="text-catch">{row.condition}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CostFigure
                    period={period}
                    monthly={amountText(row.primary)}
                    annual={row.annual && amountText(row.annual)}
                    withClaim={row.withClaim && amountText(row.withClaim)}
                  />
                  <Button
                    className="min-h-11"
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
                {policy ? (
                  <>
                    <button
                      type="button"
                      className="min-h-11 self-start font-medium text-accent"
                      aria-haspopup="dialog"
                      onClick={() => setBreakdown(index)}
                    >
                      View breakdown<span className="sr-only"> for {row.name}</span>
                    </button>
                    <Sheet
                      open={breakdown === index}
                      title={row.name + " breakdown"}
                      onClose={() => setBreakdown(null)}
                    >
                      <p className="mb-3 text-catch">{row.condition}</p>
                      {facts}
                      <p className="mt-4 text-ink-muted">{result.note}</p>
                    </Sheet>
                  </>
                ) : (
                  facts
                )}
                {source && (
                  <div className="flex flex-wrap gap-x-4">
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={source.url}
                      className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                      {source.version} rates
                    </a>
                    {source.benefits && (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={source.benefits}
                        className="inline-flex min-h-11 items-center underline underline-offset-4"
                      >
                        Policy details
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
