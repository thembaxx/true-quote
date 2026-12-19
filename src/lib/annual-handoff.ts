/**
 * The full-year handoff: reading the confirmed household and care inputs of a
 * priced medical turn, and rebuilding a complete, validated `planMedicalYear`
 * request when the person changes the GP count.
 *
 * The confirmed inputs carry over — including stated chronic spend — so a rerun
 * prices the same household. An explicit zero stays zero and is never read as a
 * missing input; a missing input takes the engine default, and the caller shows
 * that default before rerunning. The request is validated against the tool
 * schema before it is sent, so a free-text handoff can never drop a required
 * field. Pure: no network, no storage.
 */
import { medicalYearSearchSchema } from "@/lib/inputs";
import { DEFAULT_EVENT_MIX } from "@/lib/engine/medical";
import { formatZar } from "@/lib/engine/money";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { validVisits } from "@/lib/scenario-state";
import type { InlineOffer } from "@/lib/inline-result";

export interface AnnualRerunInputs {
  children: number;
  childAges?: number[];
  adults?: number;
  ageYears?: number;
  creditableCoverYears?: number;
  maxMonthlyBudgetZar?: number;
  gpVisitsPerYear: number;
  specialistVisitsPerYear: number;
  admissionsPerYear: number;
  chronicMonthlyZar?: number;
}

/**
 * Read the confirmed inputs from the turn's `planMedicalYear` call. Returns null
 * for any other tool or an input the schema rejects, so a handoff is only ever
 * built from a request the engine actually accepted.
 */
export function confirmedAnnualInputs(
  call: { tool: string; inputs: Record<string, unknown> } | undefined,
): AnnualRerunInputs | null {
  if (!call || call.tool !== "planMedicalYear") return null;
  const parsed = medicalYearSearchSchema.safeParse(call.inputs);
  if (!parsed.success) return null;
  const mix = parsed.data;
  return {
    children: mix.children,
    ...(mix.childAges ? { childAges: mix.childAges } : {}),
    ...(mix.adults !== undefined ? { adults: mix.adults } : {}),
    ...(mix.ageYears !== undefined ? { ageYears: mix.ageYears } : {}),
    ...(mix.creditableCoverYears !== undefined
      ? { creditableCoverYears: mix.creditableCoverYears }
      : {}),
    ...(mix.maxMonthlyBudgetZar !== undefined
      ? { maxMonthlyBudgetZar: mix.maxMonthlyBudgetZar }
      : {}),
    // An explicit zero is a stated expectation; a missing input takes the
    // engine default, which the caller must show before rerunning.
    gpVisitsPerYear: mix.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear,
    specialistVisitsPerYear:
      mix.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear,
    admissionsPerYear: mix.admissionsPerYear ?? DEFAULT_EVENT_MIX.admissionsPerYear,
    ...(mix.chronicMonthlyZar !== undefined ? { chronicMonthlyZar: mix.chronicMonthlyZar } : {}),
  };
}

function detailLines(inputs: AnnualRerunInputs): string[] {
  const lines = [`- children: ${inputs.children}`];
  if (inputs.childAges) lines.push(`- childAges: ${inputs.childAges.join(", ")}`);
  if (inputs.adults !== undefined) lines.push(`- adults: ${inputs.adults}`);
  if (inputs.ageYears !== undefined) lines.push(`- ageYears: ${inputs.ageYears}`);
  if (inputs.creditableCoverYears !== undefined)
    lines.push(`- creditableCoverYears: ${inputs.creditableCoverYears}`);
  if (inputs.maxMonthlyBudgetZar !== undefined)
    lines.push(`- maxMonthlyBudgetZar: ${formatZar(inputs.maxMonthlyBudgetZar)}`);
  lines.push(`- gpVisitsPerYear: ${inputs.gpVisitsPerYear}`);
  lines.push(`- specialistVisitsPerYear: ${inputs.specialistVisitsPerYear}`);
  lines.push(`- admissionsPerYear: ${inputs.admissionsPerYear}`);
  if (inputs.chronicMonthlyZar !== undefined)
    lines.push(`- chronicMonthlyZar: ${formatZar(inputs.chronicMonthlyZar)}`);
  return lines;
}

function toSchemaInput(inputs: AnnualRerunInputs): Record<string, unknown> {
  return {
    children: inputs.children,
    ...(inputs.childAges ? { childAges: inputs.childAges } : {}),
    ...(inputs.adults !== undefined ? { adults: inputs.adults } : {}),
    ...(inputs.ageYears !== undefined ? { ageYears: inputs.ageYears } : {}),
    ...(inputs.creditableCoverYears !== undefined
      ? { creditableCoverYears: inputs.creditableCoverYears }
      : {}),
    ...(inputs.maxMonthlyBudgetZar !== undefined
      ? { maxMonthlyBudgetZar: inputs.maxMonthlyBudgetZar }
      : {}),
    gpVisitsPerYear: inputs.gpVisitsPerYear,
    specialistVisitsPerYear: inputs.specialistVisitsPerYear,
    admissionsPerYear: inputs.admissionsPerYear,
    ...(inputs.chronicMonthlyZar !== undefined
      ? { chronicMonthlyZar: inputs.chronicMonthlyZar }
      : {}),
  };
}

/**
 * Build the full-year rerun request with a new GP count, or null when the count
 * is not a valid whole visit or the complete request fails the tool schema. The
 * question names the annual intent so routing selects `planMedicalYear`, and the
 * detail lines carry every confirmed input through deterministic parsing.
 */
export function composeAnnualRerun(
  inputs: AnnualRerunInputs,
  gpVisitsPerYear: number,
): string | null {
  if (!validVisits(gpVisitsPerYear)) return null;
  const rerun: AnnualRerunInputs = { ...inputs, gpVisitsPerYear };
  if (!medicalYearSearchSchema.safeParse(toSchemaInput(rerun)).success) return null;
  return [
    "What would my whole year of medical aid cost?",
    "- comparison: Medical aid - Compare all plans",
    ...detailLines(rerun),
  ].join("\n");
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
  if (ids.length !== 2) return false;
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
  offers: readonly InlineOffer[],
  ids: readonly string[],
): AnnualEligibility {
  const known = new Set(MEDICAL_PLANS.map((plan) => plan.id));
  // An unknown plan is unavailable; a known plan this limited result simply did
  // not return is outside the results, and only a plan that is both known and
  // present supports an eligibility claim.
  for (const id of ids) if (!known.has(id)) return "unavailable";
  return bothOfferIdsPresent(offers, ids) ? "comparable" : "outside-results";
}
