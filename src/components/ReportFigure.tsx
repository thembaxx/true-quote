"use client";

import { useState } from "react";
import { Flag } from "@phosphor-icons/react/dist/csr/Flag";
import { useIntake } from "@/components/quote-context";
import { useTurnId } from "@/components/verify-context";
import { RadioGroup, RadioOption } from "@/components/ui/RadioGroup";

const REASONS = [
  { value: "amount", label: "The amount looks wrong" },
  { value: "catch", label: "The catch is wrong or missing" },
  { value: "source", label: "The source does not match" },
  { value: "other", label: "Something else" },
] as const;

type Reason = (typeof REASONS)[number]["value"];

/**
 * One-tap wrong-figure report on an offer detail. The POST carries only
 * allowlisted ids and a reason code: no prompt text, value or contact detail.
 */
export function ReportFigure({
  productId,
  field = "monthlyZar",
  className = "",
}: {
  productId: string;
  field?: string;
  className?: string;
}) {
  const turnId = useTurnId();
  const { chatId } = useIntake();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("amount");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  if (!turnId) return null;

  const submit = async () => {
    if (state === "sending") return;
    setState("sending");
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(chatId ? { chatId } : {}),
          turnId,
          productId,
          field,
          reason,
        }),
      });
      setState(response.ok ? "sent" : "failed");
    } catch {
      setState("failed");
    }
  };

  if (state === "sent") {
    return (
      <p role="status" className={`text-footnote text-ink-muted ${className}`}>
        Report sent. No conversation text or personal details were included.
      </p>
    );
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-2 rounded-control px-1 text-callout font-medium text-ink-muted underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Flag aria-hidden className="size-4" />
        Report a wrong figure
      </button>
      {open && (
        <fieldset className="mt-1 rounded-row border border-line bg-inset px-3.5 py-3">
          <legend className="px-1 text-caption font-semibold text-ink">What looks wrong?</legend>
          <RadioGroup
            value={reason}
            onValueChange={(value) => setReason(value as Reason)}
            className="gap-1"
          >
            {REASONS.map((option) => (
              <RadioOption key={option.value} value={option.value} label={option.label} />
            ))}
          </RadioGroup>
          <button
            type="button"
            onClick={() => void submit()}
            aria-disabled={state === "sending" || undefined}
            aria-busy={state === "sending" || undefined}
            className="mt-2 min-h-11 rounded-control border border-line-strong bg-shell px-4 text-callout font-medium text-ink aria-disabled:pointer-events-none aria-disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {state === "sending" ? "Sending report…" : "Send report"}
          </button>
          <p className="mt-2 text-footnote text-ink-muted">
            Sends the product and field only. Your question, household details and contact are never
            included.
          </p>
          {state === "failed" && (
            <p role="alert" className="mt-1 text-footnote text-catch">
              The report did not send. Try again later.
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
