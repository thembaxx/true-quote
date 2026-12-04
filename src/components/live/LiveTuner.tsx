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
    <section aria-label="Live comparison" className="flex flex-col gap-4 border-t border-line pt-6">
      <div>
        <p className="eyebrow text-ink-subtle">Live comparison</p>
        <h2 className="mt-1.5 text-[1.35rem] font-semibold tracking-[-0.035em] text-ink">Adjust the numbers</h2>
        <p className="mt-1 text-control text-ink-muted">
          Recalculated on this device from the same rate tables.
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
