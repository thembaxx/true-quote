import { z } from "zod";
import { assetKind, amount } from "../personal-lines";
import { reconcileNedbank } from "../nedbank";
import type { Profile } from "./review";
import { alias } from "./json";

const binding = z.strictObject({ assetId: alias, itemReference: alias, kind: assetKind });
const artifact = z.strictObject({
  issuer: alias,
  edition: alias,
  catalog: alias,
  caseId: alias,
  bindings: z.array(binding).min(1).max(50),
  // Independent redacted item allocation supplied by the reviewer.
  allocation: z.strictObject({
    quote: alias,
    totalCents: amount.positive(),
    items: z
      .array(
        z.strictObject({
          assetId: alias,
          itemReference: alias,
          premiumCents: amount,
          sasriaCents: amount,
        }),
      )
      .min(1)
      .max(50),
  }),
  response: z.unknown(),
});
export const nedbank: Profile = {
  partner: "nedbank",
  profile: "guide-2026-12-29",
  operation: "create_quote",
  check(input, context) {
    const parsed = artifact.safeParse(input);
    if (!parsed.success) return "schema_drift";
    const { bindings, allocation, response } = parsed.data;
    if (
      parsed.data.issuer !== context.issuer ||
      parsed.data.edition !== context.edition ||
      parsed.data.catalog !== context.catalog ||
      parsed.data.caseId !== context.caseId
    )
      return "identity_mismatch";
    const products = new Set(bindings.map((b) => b.kind));
    if (
      (bindings.length === 1) !== (context.scope === "standalone") ||
      products.size !== context.products.length ||
      context.products.some((k) => !products.has(k)) ||
      products.has("contents")
    )
      return "scope_mismatch";
    // Partner item aliases are required through exact binding checks below.
    const identity = z.object({ quoteReferenceNumber: alias }).safeParse(response);
    if (!identity.success) return "schema_drift";
    if (identity.data.quoteReferenceNumber !== allocation.quote) return "identity_mismatch";
    const receipt = reconcileNedbank(response, bindings);
    if (receipt.status !== "reconciled") {
      if (receipt.reason === "invalid_response") return "schema_drift";
      if (receipt.reason === "unconfirmed_fee") return "unconfirmed_fee";
      return "unreconciled";
    }
    const byId = new Map(allocation.items.map((i) => [i.assetId, i]));
    if (bindings.some((b) => byId.get(b.assetId)?.itemReference !== b.itemReference))
      return "identity_mismatch";
    if (
      byId.size !== allocation.items.length ||
      byId.size !== bindings.length ||
      allocation.totalCents !== receipt.price.totalCents ||
      receipt.price.items.some((item) => {
        const other = byId.get(item.assetId);
        return (
          !other ||
          other.premiumCents !== item.premiumCents ||
          other.sasriaCents !== item.sasriaCents
        );
      })
    )
      return "component_mismatch";
    return "requires_review";
  },
};
