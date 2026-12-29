import { z } from "zod";
import { assetKind, key } from "./personal-lines";

const common = [
  "quote_only_without_contact",
  "sandbox_and_test_data",
  "issuer_and_mandate",
  "risk_to_item_mapping",
  "billing_fees_and_discounts",
  "validity_and_retrieval",
  "accepted_terms_and_excesses",
  "redacted_example",
  "comparison_rights",
  "data_handling",
  "commercial_terms",
] as const;
const evidence = z.enum([
  ...common,
  "certificate_process",
  "score_source_or_exemption",
  "independent_issuers",
  "standalone_example",
  "bundle_terms",
]);
const submission = z.strictObject({
  partner: z.enum(["nedbank", "everything_insure", "briisk"]),
  product: assetKind,
  scope: z.enum(["standalone", "bundle"]),
  // Opaque references to reviewed evidence held outside this repository.
  references: z.partialRecord(evidence, key),
});

/** A gap report for one partner, product and scope. Cannot enable a provider. */
export function qualificationGaps(input: unknown) {
  const parsed = submission.safeParse(input);
  if (!parsed.success) return { status: "invalid_input" as const };
  const { partner, product, scope, references } = parsed.data;
  const required: z.infer<typeof evidence>[] = [
    ...common,
    scope === "standalone" ? "standalone_example" : "bundle_terms",
  ];
  if (partner === "nedbank") required.push("certificate_process", "score_source_or_exemption");
  else required.push("independent_issuers");
  const missing = required.filter((k) => !references[k]);
  return {
    partner,
    product,
    scope,
    missing,
    status: missing.length ? ("incomplete" as const) : ("requires_review" as const),
    displayEligible: false as const,
  };
}
