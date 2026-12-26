/**
 * Insurance vertical catalog fragment.
 * Loaded on demand when toolsForText() returns an insurance tool.
 */

import "@/lib/zod-jitless";
import { z } from "zod";
import { zarAmount, offerCardBase } from "./shared";

export const insuranceComponents = {
  InsuranceCard: {
    props: z.object({
      ...offerCardBase,
      finePrintCatch: z.string().max(300),
      excessZar: zarAmount.optional(),
      annualPremiumZar: zarAmount.optional(),
    }),
    description:
      "One short-term or life insurance quote from searchInsuranceQuotes (or a household insurance part). The premium heroes, then the excess per claim spotlights what the policyholder pays when claiming. finePrintCatch is REQUIRED. Shortlist is built in.",
  },
} as const;
