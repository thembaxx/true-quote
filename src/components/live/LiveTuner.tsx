"use client";

import { useMemo } from "react";
import { isToolUIPart, type UIMessage } from "ai";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { z } from "zod";
import type { Profile } from "@/lib/profile";
import { Sheet } from "@/components/ui/Sheet";
import { MedicalLivePanel, type MedicalLiveInput } from "./MedicalLivePanel";
import { InsuranceLivePanel, type InsuranceLiveInput } from "./InsuranceLivePanel";
import { CreditLivePanel, type CreditLiveInput } from "./CreditLivePanel";

const medicalInput = z.object({
  mainMemberAge: z.number(),
  children: z.number(),
  maxMonthlyBudgetZar: z.number().optional(),
});

const insuranceInput = z.object({
  product: z.enum(["car", "building", "contents", "life"]),
  sumInsuredZar: z.number(),
  ageYears: z.number(),
  maxMonthlyBudgetZar: z.number().optional(),
});

const creditInput = z.object({
  principalZar: z.number(),
  termMonths: z.number(),
  monthlyBudgetZar: z.number().optional(),
});

type LiveInput =
  | { kind: "medical"; value: MedicalLiveInput }
  | { kind: "insurance"; value: InsuranceLiveInput }
  | { kind: "credit"; value: CreditLiveInput };

/** Reads the inputs of a tool call in this turn. The live panel recomputes from them on the device. */
function readInput(message: UIMessage): LiveInput | null {
  for (const part of message.parts) {
    if (!isToolUIPart(part)) continue;
    const input = part.input;

    if (part.type === "tool-searchMedicalPlans") {
      const parsed = medicalInput.safeParse(input);
      if (parsed.success) return { kind: "medical", value: parsed.data };
    }
    if (part.type === "tool-searchInsuranceQuotes") {
      const parsed = insuranceInput.safeParse(input);
      if (parsed.success) return { kind: "insurance", value: parsed.data };
    }
    if (part.type === "tool-calculateCreditOptions") {
      const parsed = creditInput.safeParse(input);
      if (parsed.success) return { kind: "credit", value: parsed.data };
    }
  }
  return null;
}

/** True when this turn has inputs the live panels can recompute from. */
export function hasTunableInput(message: UIMessage): boolean {
  return readInput(message) !== null;
}

function Panel({
  input,
  message,
  profile,
  verified,
}: {
  input: LiveInput;
  message: UIMessage;
  profile: Profile;
  verified: boolean;
}) {
  return (
    <>
      {input.kind === "medical" && (
        <MedicalLivePanel initial={input.value} profile={profile} turnId={message.id} verified={verified} />
      )}
      {input.kind === "insurance" && (
        <InsuranceLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "credit" && (
        <CreditLivePanel initial={input.value} profile={profile} turnId={message.id} verified={verified} />
      )}
    </>
  );
}

/**
 * What-if controls. Inline on a desktop, where there is room to keep the
 * answer and the sliders in view; a tall sheet on a phone, opened from the
 * pinned verdict or the composer.
 */
export function LiveTuner({
  message,
  profile,
  verified = true,
  variant = "inline",
}: {
  message: UIMessage;
  profile: Profile;
  verified?: boolean;
  variant?: "inline" | "sheet";
}) {
  const input = useMemo(() => readInput(message), [message]);
  if (!input) return null;

  if (variant === "sheet") {
    return <Panel input={input} message={message} profile={profile} verified={verified} />;
  }

  return (
    <section
      id={`what-if-${message.id}`}
      aria-label="What if"
      className="hidden scroll-mt-20 flex-col gap-3 border-t border-line pt-5 md:flex"
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
          <SlidersHorizontal className="size-4" />
        </span>
        <div>
          <h2 className="text-title-3 font-semibold text-ink">What if?</h2>
          <p className="mt-0.5 max-w-[58ch] text-footnote leading-relaxed text-ink-muted">
            Move one number. The premium and the catch rebalance on this device, from the same rate tables.
          </p>
        </div>
      </div>
      <Panel input={input} message={message} profile={profile} verified={verified} />
    </section>
  );
}

/** The phone version: the same live panel, in a tall sheet. */
export function WhatIfSheet({
  message,
  profile,
  verified,
  open,
  onClose,
}: {
  message: UIMessage | null;
  profile: Profile;
  verified: boolean;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="What if?" snap="tall">
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-body leading-relaxed text-ink-muted">
          Move one number. The figures recompute on this device from the same rate tables. Nothing is sent back
          to the model.
        </p>
        {message ? (
          <LiveTuner message={message} profile={profile} verified={verified} variant="sheet" />
        ) : null}
      </div>
    </Sheet>
  );
}
