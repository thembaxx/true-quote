/**
 * Medical vertical catalog fragment.
 * Loaded on demand when toolsForText() returns a medical tool.
 */

import "@/lib/zod-jitless";
import { z } from "zod";
import { zarAmount, pctAmount, offerCardBase } from "./shared";

export const medicalComponents = {
  MedicalAidCard: {
    props: z.object({
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      tier: z.enum(["hospital-only", "saver", "comprehensive"]).optional(),
      gpCoverPct: pctAmount.optional(),
      specialistCoverPct: pctAmount.optional(),
      dayClinicCoverPct: pctAmount.optional(),
      admissionCoverPct: pctAmount.optional(),
      chronicMedsCoverPct: pctAmount.optional(),
      gpCopayZar: zarAmount.optional(),
      specialistCopayZar: zarAmount.optional(),
      admissionCopayZar: zarAmount.optional(),
      lateJoinerPenaltyPct: pctAmount.optional(),
      lateJoinerPenaltyZar: zarAmount.optional(),
      dayToDayNote: z.string().min(1).max(120).optional(),
      waitingPeriodNote: z.string().min(1).max(200).optional(),
      annualZar: zarAmount.optional(),
    }),
    description:
      "One medical scheme plan from searchMedicalPlans (or a household medical part). The premium heroes, then cover-share bars show what the scheme pays. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
  AnnualCostCard: {
    props: z.object({
      productId: z.string().max(80),
      category: z.enum(["medical", "insurance", "credit"]),
      provider: z.string().max(60),
      name: z.string().max(80),
      monthlyPremiumZar: zarAmount,
      annualPremiumZar: zarAmount,
      annualShortfallZar: zarAmount,
      annualTotalZar: zarAmount,
      highlight: z.string().max(120).optional(),
      finePrintCatch: z.string().max(300),
      rank: z.number().int().min(1).optional(),
      withinBudget: z.boolean().optional(),
      tier: z.enum(["hospital-only", "saver", "comprehensive"]).optional(),
      gpCoverPct: z.number().min(0).max(100).optional(),
      specialistCoverPct: z.number().min(0).max(100).optional(),
      dayClinicCoverPct: z.number().min(0).max(100).optional(),
      admissionCoverPct: z.number().min(0).max(100).optional(),
      chronicMedsCoverPct: z.number().min(0).max(100).optional(),
      lateJoinerPenaltyPct: z.number().min(0).max(100).optional(),
      lateJoinerPenaltyZar: zarAmount.optional(),
      gpCopayZar: zarAmount.optional(),
      specialistCopayZar: zarAmount.optional(),
      admissionCopayZar: zarAmount.optional(),
      dayToDayNote: z.string().min(1).max(120).optional(),
      waitingPeriodNote: z.string().min(1).max(200).optional(),
    }),
    description:
      "One plan priced over twelve months from planMedicalYear. annualTotalZar is the hero figure. finePrintCatch is REQUIRED. Shortlist is built in and locks monthlyPremiumZar.",
  },
  ScenarioSimulatorCard: {
    props: z.object({
      plan: z.string().max(120),
      scenario: z.string().max(80),
      typicalCostZar: zarAmount,
      medicalAidPaysZar: zarAmount,
      outOfPocketZar: zarAmount,
      outOfPocketSharePct: z.number().min(0).max(100).optional(),
      caveat: z.string().max(300),
    }),
    description:
      "Out-of-pocket result from simulateOutOfPocket. caveat is REQUIRED and must be copied exactly as returned.",
  },
  MicroToolCard: {
    props: z.object({
      planA: z.string().max(80),
      planB: z.string().max(80),
    }),
    description:
      "An interactive GP-visit cost explorer comparing two medical plans. planA and planB are plan ids from a prior searchMedicalPlans result.",
  },
} as const;
