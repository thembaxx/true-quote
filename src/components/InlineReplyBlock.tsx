"use client";

import { useState } from "react";
import { WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { MicroTool } from "@/components/MicroTool";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { QuoteChecklist } from "@/components/QuoteChecklist";
import { Stepper } from "@/components/ui/Stepper";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { useTurnValue } from "@/components/turn-state-context";
import { formatZar } from "@/lib/engine/money";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { runMicroTool } from "@/lib/micro-tool";
import {
  cardEntranceAnimate,
  cardEntranceInitial,
  cardEntranceTransition,
} from "@/lib/motion";
import {
  resolveReplyBlock,
  type ReplyBlockPart,
  type ReplyBlockSpec,
} from "@/lib/reply-blocks";

function InlineControlBlock({ spec }: { spec: Extract<ReplyBlockSpec, { kind: "control" }> }) {
  const [value, setValue] = useTurnValue<number>(spec.key, spec.initial);
  const clamped = Math.min(spec.max, Math.max(spec.min, value));
  const unit = spec.unit?.trim();
  const format = unit
    ? (n: number) => (unit === "R" ? formatZar(n) : `${n} ${unit}`)
    : undefined;

  return (
    <section
      data-reply-block="control"
      aria-label={spec.label}
      className="my-3 rounded-card border border-line/75 bg-shell p-4"
    >
      <Stepper
        inline
        label={spec.label}
        value={clamped}
        min={spec.min}
        max={spec.max}
        step={spec.step ?? 1}
        format={format}
        displayFormatted={Boolean(unit)}
        onChange={setValue}
      />
      {spec.choices && spec.choices.length > 0 && (
        <div className="mt-2.5">
          <ChipGroup
            label={`${spec.label} quick choices`}
            value={clamped}
            options={spec.choices
              .filter((choice) => choice >= spec.min && choice <= spec.max)
              .map((choice) => ({
                value: choice,
                label: unit === "R" ? formatZar(choice) : `${choice}`,
                ariaLabel: unit ? `${choice} ${unit}` : `${choice}`,
              }))}
            onChange={setValue}
          />
        </div>
      )}
    </section>
  );
}

function InlineGpReadoutBlock({
  spec,
}: {
  spec: Extract<ReplyBlockSpec, { kind: "gp-readout" }>;
}) {
  const [visits] = useTurnValue<number>(spec.key ?? "gpVisits", 4);
  const safeVisits = Math.max(0, Math.min(24, Math.round(visits)));
  const planA = MEDICAL_PLANS.find((p) => p.id === spec.planA);
  const planB = MEDICAL_PLANS.find((p) => p.id === spec.planB);
  const result = runMicroTool("gp-compare", {
    planA: spec.planA,
    planB: spec.planB,
    visits: safeVisits,
  });

  if (!result || !planA || !planB) return null;

  const rows = [
    { plan: planA, amount: result.first },
    { plan: planB, amount: result.second },
  ];

  return (
    <section
      data-reply-block="gp-readout"
      aria-label={spec.label ?? "Live GP cost readout"}
      className="my-3 rounded-card border border-line/75 bg-inset/50 p-4 text-body"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-semibold text-ink">{spec.label ?? "Live GP cost readout"}</span>
        <span className="text-caption tabular-nums text-ink-muted">
          {safeVisits} {safeVisits === 1 ? "visit" : "visits"} / year
        </span>
      </div>
      <dl className="mt-2 grid gap-2.5 border-t border-line/60 pt-2.5 tabular-nums">
        {rows.map(({ plan, amount }) => (
          <div key={plan.id} className="grid gap-0.5">
            <dt className="text-callout font-medium text-ink">
              {plan.scheme} {plan.plan}
            </dt>
            <dd className="flex flex-col gap-0.5">
              <span className="text-callout text-catch">{plan.finePrintCatch}</span>
              <span className="text-callout font-semibold text-ink">{formatZar(amount)}</span>
            </dd>
          </div>
        ))}
      </dl>
      {result.switchAt !== null && (
        <p className="mt-2 text-callout text-ink-muted">
          Plans switch at {result.switchAt} {result.switchAt === 1 ? "visit" : "visits"}.
        </p>
      )}
    </section>
  );
}

/**
 * Renders one interleaved reply block inline at the reply's surface, rhythm,
 * and alignment. Keeps the last valid block mounted if a streamed continuation
 * breaks, surfacing a separate non-destructive status warning.
 */
export function InlineReplyBlock({ part }: { part: ReplyBlockPart }) {
  const reduce = useAppReducedMotion();
  const [lastValid, setLastValid] = useState<{
    id: string;
    code: string;
    spec: ReplyBlockSpec;
  } | null>(null);
  const previous = lastValid && lastValid.id === part.id ? lastValid.spec : null;
  const resolved = resolveReplyBlock(part, previous);

  if (
    resolved.spec &&
    (!lastValid || lastValid.id !== part.id || lastValid.code !== part.code)
  ) {
    setLastValid({ id: part.id, code: part.code, spec: resolved.spec });
  }

  const spec = resolved.spec;

  if (!spec && resolved.pending) {
    return (
      <div
        role="status"
        aria-label="Preparing interactive block"
        className="my-3 h-14 rounded-card border border-line/60 bg-inset/40"
      />
    );
  }

  return (
    <motion.div
      key={part.id}
      data-reply-block-id={part.id}
      data-entrance-delay={0}
      initial={cardEntranceInitial(reduce)}
      animate={cardEntranceAnimate(reduce)}
      transition={cardEntranceTransition(0, reduce)}
      className="my-3"
    >
      {spec?.kind === "gp-compare" ? (
        <MicroTool
          planA={spec.planA}
          planB={spec.planB}
          stateKey={spec.key}
          initialVisits={spec.initialVisits}
        />
      ) : spec?.kind === "gp-readout" ? (
        <InlineGpReadoutBlock spec={spec} />
      ) : spec?.kind === "quote-check" ? (
        <QuoteChecklist productId={spec.productId} category={spec.category} />
      ) : spec?.kind === "control" ? (
        <InlineControlBlock spec={spec} />
      ) : null}
      {resolved.warning && (
        <p role="status" className="mt-2 flex items-center gap-1.5 text-callout text-catch">
          <WarningCircle aria-hidden className="size-4 shrink-0" />
          <span>{resolved.warning}</span>
        </p>
      )}
    </motion.div>
  );
}
