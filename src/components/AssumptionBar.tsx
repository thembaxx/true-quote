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
function Edit({ target, call, close }: { target: Key; call: ToolCallInputs; close: () => void }) {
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
}: {
  chips: readonly AssumptionChip[];
  onChange?: () => void;
  className?: string;
  call?: ToolCallInputs;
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
          <Edit key={editing} target={editing} call={call} close={close} />
        </div>
      )}
    </div>
  );
}
