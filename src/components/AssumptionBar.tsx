"use client";
import { useRef, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import { assumptionChips, type AssumptionChip } from "@/lib/assumptions";
import type { ToolCallInputs } from "@/lib/saved-checks";
import { FIELDS, validateStep, type IntakeAnswers, type IntakeValue } from "@/lib/intake";
import { formatZar } from "@/lib/engine/money";
import { personalLoanLimitZar, termOptions } from "@/lib/entry-values";
import { IntakeField } from "./intake/IntakeField";
import { useIntake } from "./quote-context";
import { householdPreview, type HouseholdShape } from "@/lib/household-preview";
import type { InlineOffer } from "@/lib/inline-result";

function shapeFrom(inputs: Record<string, unknown>): HouseholdShape {
  const adults = typeof inputs.adults === "number" ? inputs.adults : 1;
  const children = typeof inputs.children === "number" ? inputs.children : 0;
  const childAges = Array.isArray(inputs.childAges)
    ? inputs.childAges.filter((age): age is number => typeof age === "number")
    : undefined;
  return {
    adults,
    children,
    ...(childAges ? { childAges } : {}),
    ...(typeof inputs.ageYears === "number" ? { ageYears: inputs.ageYears } : {}),
    ...(typeof inputs.creditableCoverYears === "number"
      ? { creditableCoverYears: inputs.creditableCoverYears }
      : {}),
  };
}

const fields = {
  adults: "adults",
  children: "children",
  termMonths: "loanTerm",
  sumInsuredZar: "sumInsured",
  principalZar: "loanAmount",
  desiredLimitZar: "cardLimit",
} as const;
type Key = keyof typeof fields;
const button =
  "inline-flex min-h-11 items-center gap-1 rounded-control px-1 sm:px-2 text-body font-medium text-accent hover:bg-accent-soft focus-visible:outline-2";
function Edit({
  target,
  call,
  close,
  offers,
}: {
  target: Key;
  call: ToolCallInputs;
  close: () => void;
  offers?: readonly InlineOffer[];
}) {
  const { onSubmit, busy } = useIntake();
  const id = fields[target];
  const [value, set] = useState<IntakeValue>(call.inputs[target] as number);
  const [ages, changeAges] = useState<IntakeValue>(
    Array.isArray(call.inputs.childAges) ? call.inputs.childAges : undefined,
  );
  const [error, fail] = useState(false);
  const sent = useRef(false);
  const question =
    call.tool === "calculateHomeLoanOptions"
      ? "home loan"
      : call.tool === "calculateCreditOptions"
        ? "personal loan"
        : "";
  const { min, max } = termOptions(question);
  const count = id === "children" && typeof value === "number" ? value : 0;
  const children = count > 0 && count <= 10;
  const childAges = Array.isArray(ages) ? ages.slice(0, count) : [];
  const issue =
    typeof value !== "number"
      ? "Enter a number."
      : id === "loanAmount" &&
          call.tool === "calculateCreditOptions" &&
          value > personalLoanLimitZar
        ? "Enter a personal loan amount up to " + formatZar(personalLoanLimitZar) + "."
        : id === "loanTerm" && (value < min || value > max)
          ? "Choose a supported term."
          : (validateStep(id, value)?.message ??
            (children ? validateStep("childAges", childAges, { children: count })?.message : null));
  const changed =
    value !== call.inputs[target] ||
    (children && JSON.stringify(childAges) !== JSON.stringify(call.inputs.childAges));
  const preview = issue ? null : assumptionChips([{ [target]: value }])[0]?.label;
  // A household change preview priced on the same rate cards: only figures
  // that move are shown, each with the old amount beside the new one. It is
  // an estimate; Compare again still asks for the checked answer.
  function previewChanges() {
    if (!offers?.length || issue || typeof value !== "number") return [];
    if (target !== "adults" && target !== "children") return [];
    const nextInputs: Record<string, unknown> = { ...call.inputs, [target]: value };
    if (target === "children") {
      if (value > 0 && Array.isArray(ages)) nextInputs.childAges = ages.slice(0, value);
      else delete nextInputs.childAges;
    } else if (
      typeof nextInputs.children === "number" &&
      nextInputs.children > 0 &&
      Array.isArray(ages) &&
      ages.length >= nextInputs.children
    ) {
      nextInputs.childAges = ages.slice(0, nextInputs.children);
    }
    return householdPreview(offers, shapeFrom(call.inputs), shapeFrom(nextInputs));
  }
  const changes = previewChanges();
  function apply() {
    if (!changed || busy || sent.current || issue || typeof value !== "number") return;
    const answers: IntakeAnswers = {};
    for (const [name, field] of Object.entries(fields)) {
      const original = call.inputs[name];
      if (typeof original === "number" && !validateStep(field, original)) answers[field] = original;
    }
    answers[id] = value;
    if (
      id === "adults" &&
      answers.children &&
      Array.isArray(ages) &&
      !validateStep("childAges", ages, answers)
    )
      answers.childAges = ages.slice(0, answers.children);
    if (children) answers.childAges = childAges;
    sent.current = true;
    if (onSubmit(answers) === false) {
      sent.current = false;
      fail(true);
    } else close();
  }
  return (
    <div
      role="group"
      aria-label="Edit comparison details"
      className="w-full space-y-3 border-y border-line py-4 text-body"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <h3 className="font-semibold">{FIELDS[id].question}</h3>
      <IntakeField id={id} question={question} value={value} onChange={set} />
      {children && (
        <>
          <p>Check each child’s age for the new household.</p>
          <IntakeField
            id="childAges"
            value={childAges}
            answers={{ children: count }}
            onChange={changeAges}
          />
        </>
      )}
      <p role="status" className={issue ? "text-catch" : "text-ink-muted"}>
        {issue ??
          (changed
            ? "Recalculate with " + preview + ". Your original comparison stays here."
            : "Change a value to compare again.")}
      </p>
      {changes.length > 0 && (
        <div role="status" className="rounded-input bg-inset px-3 py-2.5" data-household-preview="">
          <p className="text-caption font-semibold text-ink">Monthly premium change preview</p>
          <ul className="mt-1 flex flex-col gap-1.5">
            {changes.map((row) => (
              <li
                key={row.productId}
                className="flex flex-wrap items-baseline justify-between gap-x-3 text-caption"
              >
                <span className="min-w-0 text-ink-muted">{row.label}</span>
                <span className="tabular-nums text-ink">
                  <span className="text-ink-muted">{formatZar(row.oldZar)}</span>
                  {" → "}
                  <span className="font-semibold">{formatZar(row.newZar)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-footnote text-ink-muted">
            Estimate on the same rate cards. Compare again to refresh the checked answer.
          </p>
        </div>
      )}
      {error && <p role="alert">Wait for the current answer and try again.</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-11 rounded-control bg-accent-fill px-4 font-medium text-on-accent disabled:opacity-60"
          disabled={busy || !!issue || !changed}
          onClick={apply}
        >
          Compare again
        </button>
        <button type="button" className={button} onClick={close}>
          Cancel
        </button>
      </div>
    </div>
  );
}
export function AssumptionBar({
  chips,
  onChange,
  className = "",
  call,
  offers,
}: {
  chips: readonly AssumptionChip[];
  onChange?: () => void;
  className?: string;
  call?: ToolCallInputs;
  offers?: readonly InlineOffer[];
}) {
  const [editing, edit] = useState<Key | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  function close() {
    edit(null);
    trigger.current?.focus({ preventScroll: true });
  }
  if (!chips.length) return null;
  return (
    <div
      role="group"
      aria-label="Details used for this comparison"
      className={"flex min-w-0 flex-wrap items-center gap-x-1 " + className}
    >
      {chips.map((chip) => {
        const key = chip.key as Key;
        return call && fields[key] && typeof call.inputs[key] === "number" ? (
          <button
            key={key}
            type="button"
            aria-label={"Edit " + chip.label}
            aria-expanded={editing === key}
            className={button + " aria-expanded:bg-accent-soft"}
            onClick={(e) => {
              trigger.current = e.currentTarget;
              if (editing === key) return close();
              edit(key);
              requestAnimationFrame(() =>
                panel.current?.querySelector<HTMLElement>("input,button")?.focus(),
              );
            }}
          >
            {chip.label}
            <PencilSimple aria-hidden />
          </button>
        ) : (
          <span key={key} className="mr-2 text-body text-ink-muted">
            {chip.label}
          </span>
        );
      })}
      {onChange && !call && (
        <button type="button" onClick={onChange} className={button}>
          Adjust details
        </button>
      )}
      {call && editing && (
        <div ref={panel} className="w-full">
          <Edit key={editing} target={editing} call={call} close={close} offers={offers} />
        </div>
      )}
    </div>
  );
}
