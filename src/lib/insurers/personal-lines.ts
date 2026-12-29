import { z } from "zod";

// One policy price in a single billing period. All charges are in ZAR cents.
// Item premiums exclude Sasria and the policy-wide adjustments below.
export const assetKind = z.enum(["car", "building", "contents"]);
export const amount = z.number().int().nonnegative().max(10_000_000_000);
export const key = z
  .string()
  .min(1)
  .max(128)
  .refine((s) => s === s.trim());
export const assetIdentity = z.strictObject({ assetId: key, kind: assetKind });
const charge = assetIdentity.extend({ premiumCents: amount, sasriaCents: amount });

export const policyPrice = z
  .strictObject({
    items: z.array(charge).min(1).max(50),
    policyFeeCents: amount,
    discountCents: amount,
    totalCents: amount.positive(),
  })
  .refine(
    (p) => new Set(p.items.map((i) => i.assetId)).size === p.items.length,
    "Duplicate insured asset",
  )
  .refine(
    (p) =>
      p.items.reduce((sum, i) => sum + i.premiumCents + i.sasriaCents, 0) +
        p.policyFeeCents -
        p.discountCents ===
      p.totalCents,
    "Unreconciled policy total",
  );

export type PolicyPrice = z.infer<typeof policyPrice>;
