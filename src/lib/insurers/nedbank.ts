import { z } from "zod";
import { assetIdentity, key, policyPrice } from "./personal-lines";

// The public guide represents money as decimal rand. Reject fractional cents,
// strings and missing currencies rather than guessing a unit or rounding.
const zar = z
  .strictObject({
    currency: z.literal("ZAR"),
    value: z
      .number()
      .nonnegative()
      .max(100_000_000)
      .refine((v) => Math.round(v * 100) / 100 === v),
  })
  .transform(({ value }) => Math.round(value * 100));

const binding = assetIdentity.extend({ itemReference: key });
const expected = z.array(binding).min(1).max(50);
const response = z.strictObject({
  quoteReferenceNumber: key,
  status: z.literal("SUCCESS"),
  product: z.literal("NEDBANK INSURANCE"),
  policyFee: zar,
  totalPremium: zar,
  quoteItems: z
    .array(
      z.strictObject({
        type: z.enum(["Motor", "Building"]),
        items: z
          .array(
            z.strictObject({
              itemreference: key,
              status: z.literal("SUCCESS"),
              premium: zar,
              sasria: zar,
            }),
          )
          .min(1)
          .max(50),
      }),
    )
    .min(1)
    .max(50),
});

type Binding = z.infer<typeof binding>;
function unavailable(
  reason:
    | "invalid_request"
    | "unsupported_asset"
    | "invalid_response"
    | "unconfirmed_fee"
    | "item_mismatch"
    | "total_mismatch",
) {
  return { status: "unavailable" as const, reason };
}

/** Offline decoder only. A balanced receipt proves no frequency, expiry or excess.
 * Never log partner data or return identifiers suitable for accepting a quote. */
export function reconcileNedbank(raw: unknown, requested: readonly Binding[]) {
  const risks = expected.safeParse(requested);
  if (!risks.success) return unavailable("invalid_request");
  if (risks.data.some((a) => a.kind === "contents")) return unavailable("unsupported_asset");
  const remaining = new Map(risks.data.map((a) => [a.itemReference, a]));
  if (
    remaining.size !== risks.data.length ||
    new Set(risks.data.map((a) => a.assetId)).size !== risks.data.length
  )
    return unavailable("invalid_request");

  const parsed = response.safeParse(raw);
  if (!parsed.success) return unavailable("invalid_response");
  const quote = parsed.data;
  // The only documented fee is zero. Its inclusion basis is unknown otherwise.
  if (quote.policyFee !== 0) return unavailable("unconfirmed_fee");
  const items = [];
  for (const group of quote.quoteItems) {
    const kind = group.type === "Motor" ? "car" : "building";
    for (const item of group.items) {
      const risk = remaining.get(item.itemreference);
      if (!risk || risk.kind !== kind) return unavailable("item_mismatch");
      remaining.delete(item.itemreference);
      items.push({
        assetId: risk.assetId,
        kind,
        premiumCents: item.premium,
        sasriaCents: item.sasria,
      });
    }
  }
  if (remaining.size) return unavailable("item_mismatch");
  // No inferred discount to balance an unexplained difference.
  const price = policyPrice.safeParse({
    items,
    policyFeeCents: quote.policyFee,
    discountCents: 0,
    totalCents: quote.totalPremium,
  });
  if (!price.success) return unavailable("total_mismatch");
  return {
    status: "reconciled" as const,
    evidence: "documentation_fixture" as const,
    price: price.data,
    billing: null,
    expiresAt: null,
    annualCents: null,
    monthlyCents: null,
    displayEligible: false as const,
    missing: ["billing", "validity", "accepted_cover", "excesses", "display_rights"] as const,
  };
}
