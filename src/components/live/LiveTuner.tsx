"use client";

import { useMemo } from "react";
import { isToolUIPart, type UIMessage } from "ai";
import { z } from "zod";
import type { Profile } from "@/lib/profile";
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

/** Sliders that recompute a comparison locally, using the same engine the tools use. */
export function LiveTuner({
  message,
  profile,
  verified = true,
}: {
  message: UIMessage;
  profile: Profile;
  verified?: boolean;
}) {
  const input = useMemo(() => readInput(message), [message]);
  if (!input) return null;

  return (
    <section
      id="what-if"
      aria-label="What if"
      className="flex scroll-mt-24 flex-col gap-4 border-t border-line pt-6"
    >
      <div>
        <p className="eyebrow text-ink-subtle">What if</p>
        <h2 className="mt-1.5 text-[1.35rem] font-semibold tracking-[-0.035em] text-ink">Move one number.</h2>
        <p className="mt-1 text-control text-ink-muted">
          The premium and the catch rebalance on this device, from the same rate tables.
        </p>
      </div>
      {input.kind === "medical" && (
        <MedicalLivePanel initial={input.value} profile={profile} turnId={message.id} verified={verified} />
      )}
      {input.kind === "insurance" && (
        <InsuranceLivePanel initial={input.value} turnId={message.id} verified={verified} />
      )}
      {input.kind === "credit" && (
        <CreditLivePanel initial={input.value} profile={profile} turnId={message.id} verified={verified} />
      )}
    </section>
  );
}
