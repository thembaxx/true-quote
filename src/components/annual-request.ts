import {
  annualCare,
  annualCareSchema,
  type AnnualRerunRequest,
  type AnnualRerunInputs,
  type GpRequest,
} from "@/lib/annual-handoff";
import type { InlineOffer } from "@/lib/inline-result";

/** Both selected cards must be present before the recorded care mix can be reused. */
export function annualInputsForPair(
  offers: readonly InlineOffer[],
  ids: readonly [string, string],
  original: AnnualRerunInputs | null,
): AnnualRerunInputs | null {
  return original !== null &&
    ids[0] !== ids[1] &&
    ids.every((id) => offers.some((offer) => offer.productId === id))
    ? original
    : null;
}

export function annualDraftFor(
  source: string,
  original: AnnualRerunInputs,
  ids: [string, string],
  visits: number,
  specialistVisitsPerYear = original.specialistVisitsPerYear,
  revision = 0,
  requestId = crypto.randomUUID(),
): GpRequest {
  return {
    source,
    ids,
    visits,
    revision,
    requestId,
    care: annualCare(original, visits, specialistVisitsPerYear),
  };
}

export function annualRequestIsComplete(request: AnnualRerunRequest): request is GpRequest {
  return request.requestId !== undefined && annualCareSchema.safeParse(request.care).success;
}
