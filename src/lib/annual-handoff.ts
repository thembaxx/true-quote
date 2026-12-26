import "@/lib/zod-jitless";
import { z } from "zod";
import { medicalYearSearchSchema } from "@/lib/inputs";
import { DEFAULT_EVENT_MIX } from "@/lib/engine/medical";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { validVisits } from "@/lib/scenario-state";
import type { InlineOffer } from "@/lib/inline-result";

export type AnnualRerunInputs = z.infer<typeof medicalYearSearchSchema> & {
  gpVisitsPerYear: number;
  specialistVisitsPerYear: number;
  admissionsPerYear: number;
};

export const annualCareSchema = z.strictObject({
  gpVisitsPerYear: medicalYearSearchSchema.shape.gpVisitsPerYear.unwrap(),
  specialistVisitsPerYear: medicalYearSearchSchema.shape.specialistVisitsPerYear.unwrap(),
  chronicMonthlyZar: medicalYearSearchSchema.shape.chronicMonthlyZar.unwrap().optional(),
  admissionsPerYear: medicalYearSearchSchema.shape.admissionsPerYear.unwrap(),
});
export type AnnualCareInputs = z.infer<typeof annualCareSchema>;

export const gpRequestSchema = z.strictObject({
  source: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  ids: z.tuple([z.string().min(1).max(80), z.string().min(1).max(80)]).refine(([a, b]) => a !== b),
  visits: medicalYearSearchSchema.shape.gpVisitsPerYear.unwrap(),
  revision: z.number().int().nonnegative(),
  requestId: z.string().uuid(),
  /** Entire declared year, not only the field whose button was pressed. */
  care: annualCareSchema,
});
export type GpRequest = z.infer<typeof gpRequestSchema>;
/** Client handoff before DeskTransport stamps it with its user-message id. */
export type AnnualRerunRequest = Omit<GpRequest, "requestId"> &
  Partial<Pick<GpRequest, "requestId">>;

export function confirmedAnnualInputs(
  call: { tool: string; inputs: unknown } | undefined,
): AnnualRerunInputs | null {
  if (!call || call.tool !== "planMedicalYear") return null;
  const parsed = medicalYearSearchSchema.safeParse(call.inputs);
  if (!parsed.success) return null;
  const mix = parsed.data;
  return {
    ...mix,
    gpVisitsPerYear: mix.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear,
    specialistVisitsPerYear:
      mix.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear,
    admissionsPerYear: mix.admissionsPerYear ?? DEFAULT_EVENT_MIX.admissionsPerYear,
  };
}

// Reprice only the GP count. Preserve the schema's full set of optional fields.
export function annualCare(
  inputs: AnnualRerunInputs,
  visits = inputs.gpVisitsPerYear,
  specialistVisitsPerYear = inputs.specialistVisitsPerYear,
): AnnualCareInputs {
  return {
    gpVisitsPerYear: visits,
    specialistVisitsPerYear,
    ...(inputs.chronicMonthlyZar !== undefined
      ? { chronicMonthlyZar: inputs.chronicMonthlyZar }
      : {}),
    admissionsPerYear: inputs.admissionsPerYear,
  };
}

export function composeAnnualRerun(inputs: AnnualRerunInputs, gpVisitsPerYear: number) {
  if (!validVisits(gpVisitsPerYear)) return null;
  return confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { ...inputs, gpVisitsPerYear } });
}

/**
 * Both plans the comparison names must be in the returned offers before they
 * are compared. A limited result set can omit an offer, which is not the same
 * as the plan being unavailable.
 */
export function bothOfferIdsPresent(
  offers: readonly InlineOffer[],
  ids: readonly string[],
): boolean {
  if (ids.length !== 2 || ids[0] === ids[1]) return false;
  const present = new Set(offers.map((offer) => offer.productId));
  return ids.every((id) => present.has(id));
}

export type AnnualEligibility = "comparable" | "outside-results" | "unavailable";

/**
 * Whether the two named plans can be compared in this result set. "outside
 * returned results" means the plan is in the rate table but this limited result
 * omitted it; "unavailable" means it is not a known plan at all. Only the first
 * supports an eligibility claim.
 */
export function annualEligibility(
  offers: readonly { productId: string; category?: string }[],
  ids: readonly string[],
): AnnualEligibility {
  const known = new Set(MEDICAL_PLANS.map((plan) => plan.id));
  // An unknown plan is unavailable; a known plan this limited result simply did
  // not return is outside the results, and only a plan that is both known and
  // present supports an eligibility claim.
  for (const id of ids) if (!known.has(id)) return "unavailable";
  return ids.every((id) =>
    offers.some((offer) => offer.category === "medical" && offer.productId === id),
  )
    ? "comparable"
    : "outside-results";
}
