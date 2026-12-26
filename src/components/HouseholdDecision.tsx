"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import "@/lib/zod-jitless";
import { z } from "zod";
import { CatchBlock } from "@/components/cards/CardExtras";
import { DecisionBudget } from "@/components/DecisionBudget";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Select } from "@/components/ui/Select";
import { formatZar } from "@/lib/engine/money";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
  duration,
  ease,
  press,
  spring,
} from "@/lib/motion";
import { householdShareText } from "@/lib/share-plan";
import type { HouseholdChoices, prepareHouseholdSwitches } from "@/lib/household-switching";

const category = z.enum(["medical", "insurance", "credit"]);
const labels = { medical: "Medical aid", insurance: "Insurance", credit: "Loan" };
const pickerLabels = {
  medical: "Medical aid plan",
  insurance: "Insurance policy",
  credit: "Loan offer",
};
export const householdDecisionOutput = z.object({
  // Keep the original inputs for the lazily loaded engine to validate against its full schema.
  inputs: z.looseObject({
    monthlyBudgetZar: z.number().nonnegative(),
    suggestedBudget: z.boolean().optional(),
  }),
  parts: z
    .array(
      z.object({
        category,
        productId: z.string(),
        provider: z.string(),
        name: z.string(),
        finePrintCatch: z.string().trim().min(1),
        monthlyZar: z.number().nonnegative(),
        annualZar: z.number().nonnegative(),
      }),
    )
    .min(1),
  unpriced: z.array(z.object({ category, reason: z.string() })),
  monthlyTotalZar: z.number().nonnegative(),
  annualTotalZar: z.number().nonnegative(),
});

type Prepared = ReturnType<typeof prepareHouseholdSwitches>;
type SwitchState =
  | Exclude<Prepared, { status: "ready" }>
  | { status: "idle" | "loading" | "failed" }
  | (Extract<Prepared, { status: "ready" }> & {
      select: typeof import("@/lib/household-switching").householdSelection;
    });

export function HouseholdDecision({
  output,
  turnId,
  onRecheck,
}: {
  output: z.infer<typeof householdDecisionOutput>;
  turnId: string;
  onRecheck?: () => void;
}) {
  const reduce = useAppReducedMotion();
  const [switches, setSwitches] = useState<SwitchState>({ status: "idle" });
  const [choices, setChoices] = useState<HouseholdChoices>({});
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    [],
  );
  async function loadAlternatives() {
    setSwitches({ status: "loading" });
    try {
      const engine = await import("@/lib/household-switching");
      const prepared = engine.prepareHouseholdSwitches(output);
      setSwitches(
        prepared.status === "ready" ? { ...prepared, select: engine.householdSelection } : prepared,
      );
    } catch {
      setSwitches({ status: "failed" });
    }
  }

  const partial = output.unpriced.length > 0;
  const selection =
    switches.status === "ready" ? switches.select(output, switches.options, choices) : output;
  const adjusted = selection.parts.some((part, i) => part.productId !== output.parts[i].productId);
  const unavailable =
    switches.status === "missing-inputs" || switches.status === "different-baseline";
  const canLoad = switches.status === "idle" || switches.status === "failed";
  const button =
    "min-h-11 rounded-control px-2 font-medium text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:text-ink-muted aria-disabled:no-underline";

  return (
    <motion.section
      aria-label="Household affordability"
      data-entrance-delay={0}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(0, reduce)}
      className="space-y-4 text-body"
    >
      <h2 className="text-title-3 font-semibold text-ink">Household affordability</h2>
      {partial && (
        <div className="space-y-1 text-catch">
          <p className="font-semibold">This is a partial total, not a full household budget.</p>
          <ul className="list-disc pl-5">
            {output.unpriced.map(({ category, reason }) => (
              <li key={category}>
                {labels[category]}: {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-ink-muted">
        {adjusted
          ? "You’re viewing an estimate using the same household details and the rate tables on this device. This doesn’t change the original comparison."
          : "The original comparison starts with the lowest-cost options from the matching rate tables. These are estimates, not live quotes."}
      </p>
      <div className="space-y-1">
        <button
          type="button"
          className={button}
          aria-disabled={!canLoad}
          tabIndex={canLoad ? undefined : -1}
          onClick={() => {
            if (canLoad) void loadAlternatives();
          }}
        >
          {switches.status === "failed"
            ? "Retry loading alternatives"
            : switches.status === "idle"
              ? "Try other household options"
              : switches.status === "loading"
                ? "Loading household options"
                : "Household options"}
        </button>
        {switches.status === "loading" && (
          <p role="status">Checking alternatives against the original comparison…</p>
        )}
        {switches.status === "failed" && (
          <p role="alert" className="text-catch">
            Couldn’t load alternatives. Your original comparison is unchanged.
          </p>
        )}
        {switches.status === "ready" && (
          <p role="status" className="text-ink-muted">
            Choose another option in any of the available lists below.
          </p>
        )}
        {switches.status === "no-alternatives" && (
          <p role="status">No other options match these details in the current tables.</p>
        )}
        {unavailable && (
          <>
            <p role="status" className="text-catch">
              Run a new household comparison before trying alternatives. This device can’t reproduce
              the original comparison.
            </p>
            {onRecheck && (
              <button type="button" className={button} onClick={onRecheck}>
                Run comparison again
              </button>
            )}
          </>
        )}
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {selection.parts.map((part, index) => {
          const options = switches.status === "ready" ? switches.options[part.category] : [];
          const originalPart = output.parts[index];
          return (
            <li key={part.category} className="space-y-2 py-3">
              <h3 className="font-semibold text-ink">
                {labels[part.category]}
                {options.length > 1 ? "" : `, ${part.provider} ${part.name}`}
              </h3>
              {options.length > 1 && (
                <Select
                  label={pickerLabels[part.category]}
                  value={part.productId}
                  options={options.map((option) => ({
                    value: option.productId,
                    label: `${option.provider}, ${option.name}`,
                  }))}
                  onChange={(productId) =>
                    setChoices((current) => ({ ...current, [part.category]: productId }))
                  }
                />
              )}
              <CatchBlock
                variant="inline"
                full
                text={part.finePrintCatch}
                provider={part.provider}
                name={part.name}
              />
              <p className="tabular-nums">
                {formatZar(part.monthlyZar)} a month, {formatZar(part.annualZar)} over the next 12
                months
              </p>
              {part.productId !== originalPart.productId && (
                <p className="text-ink-muted">
                  Originally: {originalPart.provider} {originalPart.name},{" "}
                  {formatZar(originalPart.monthlyZar)} a month
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div aria-live="polite" aria-atomic="true" className="space-y-2">
        <dl className="space-y-1">
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>{partial ? "Priced monthly subtotal" : "Monthly total"}</dt>
            <dd className="figure text-figure font-semibold tabular-nums">
              {formatZar(selection.monthlyTotalZar)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4">
            <dt>{partial ? "Priced 12-month subtotal" : "Next 12 months"}</dt>
            <dd className="figure text-figure-row font-semibold tabular-nums">
              {formatZar(selection.annualTotalZar)}
            </dd>
          </div>
        </dl>
        {adjusted && (
          <p className="text-ink-muted">
            {partial ? "Original priced subtotal" : "Original totals"}:{" "}
            {formatZar(output.monthlyTotalZar)} a month, {formatZar(output.annualTotalZar)} over the
            next 12 months
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {switches.status === "ready" && (
          <button
            type="button"
            className={button}
            aria-disabled={!adjusted}
            onClick={() => {
              if (adjusted) setChoices({});
            }}
          >
            Reset to original options
          </button>
        )}
        <motion.button
          type="button"
          whileTap={reduce ? undefined : press}
          transition={spring.snappy}
          className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-shell px-4 text-callout font-medium text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={async () => {
            const text = householdShareText({
              parts: selection.parts,
              unpriced: output.unpriced,
              monthlyTotalZar: selection.monthlyTotalZar,
              annualTotalZar: selection.annualTotalZar,
            });
            let ok = false;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                ok = true;
              }
            } catch {
              ok = false;
            }
            if (!ok) {
              try {
                const area = document.createElement("textarea");
                area.value = text;
                area.setAttribute("readonly", "");
                area.className = "sr-only";
                document.body.appendChild(area);
                area.select();
                ok = document.execCommand("copy");
                area.remove();
              } catch {
                ok = false;
              }
            }
            setCopyState(ok ? "copied" : "failed");
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopyState("idle"), 2400);
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {copyState === "copied" ? (
              <motion.span
                key="copied"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                className="inline-flex"
              >
                <Check aria-hidden className="size-4 text-verify" weight="bold" />
              </motion.span>
            ) : (
              <motion.span
                key="copy"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                className="inline-flex"
              >
                <Copy aria-hidden className="size-4" />
              </motion.span>
            )}
          </AnimatePresence>
          <span>
            {copyState === "copied"
              ? "Summary copied"
              : copyState === "failed"
                ? "Could not copy summary"
                : "Copy household summary"}
          </span>
        </motion.button>
      </div>
      {copyState !== "idle" && (
        <p role="status" className="text-footnote text-ink-muted">
          {copyState === "copied"
            ? "Copied catches and 12-month totals. Private notes and household details were left out."
            : "Clipboard access was blocked. Select the figures above to copy them."}
        </p>
      )}
      <p className="text-ink-muted">
        The 12-month view includes expected medical care costs, assumes no insurance claims, and
        includes the loan initiation fee where applicable.
      </p>
      {output.inputs.suggestedBudget && (
        <p className="text-ink-muted">
          You gave your income. The starting budget below is an estimate based on that income.
          Change it to what you can spend each month.
        </p>
      )}
      <DecisionBudget
        monthlyZar={selection.monthlyTotalZar}
        initial={output.inputs.monthlyBudgetZar}
        partial={partial}
        turnId={turnId}
      />
    </motion.section>
  );
}
