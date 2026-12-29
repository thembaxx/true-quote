import { createHash } from "node:crypto";
import { z } from "zod";
import { assetKind } from "../personal-lines";
import { nedbank } from "./nedbank-profile";
import { alias, readEvidenceJson } from "./json";

const manifest = z.strictObject({
  source: z.literal("redacted_example"),
  partner: z.string().regex(/^[a-z-]{1,32}$/),
  issuer: alias,
  caseId: alias,
  reviewer: alias,
  permission: alias,
  operation: z.literal("create_quote"),
  scope: z.enum(["standalone", "bundle"]),
  products: z.array(assetKind).min(1).max(3),
  profile: z.string().regex(/^[a-z0-9-]{1,48}$/),
  edition: alias,
  catalog: alias,
  issued: z.iso.date(),
  captured: z.iso.date(),
  retainUntil: z.iso.date(),
  use: z.literal("local_review_only"),
  redaction: z.literal("opaque_ids_v1"),
  expected: z.literal("reconciled"),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const envelope = z.strictObject({ manifest, artifact: z.string().min(1) });
type Manifest = z.infer<typeof manifest>;
type Finding =
  | "schema_drift"
  | "scope_mismatch"
  | "unconfirmed_fee"
  | "unreconciled"
  | "identity_mismatch"
  | "component_mismatch"
  | "requires_review";
export interface Profile {
  partner: string;
  profile: string;
  operation: Manifest["operation"];
  check: (input: unknown, context: Manifest) => Finding;
}

// Explicit local allowlist. A manifest cannot select a module, file or URL.
const profiles: readonly Profile[] = [nedbank];

export function reviewEvidence(raw: string, now = Date.now()) {
  const safe = { displayEligible: false, partnerValidated: false, source: "restricted_review" };
  function report(
    status:
      | Finding
      | "invalid_input"
      | "invalid_manifest"
      | "outside_window"
      | "digest_mismatch"
      | "unsupported_profile",
  ) {
    return { ...safe, status };
  }
  try {
    const parsed = envelope.safeParse(readEvidenceJson(raw));
    if (!parsed.success) return report("invalid_manifest");
    const { manifest: m, artifact: data } = parsed.data;
    if (new Set(m.products).size !== m.products.length) return report("invalid_manifest");
    const today = new Date(now).toISOString().slice(0, 10);
    if (m.issued > m.captured || m.captured > today || today >= m.retainUntil)
      return report("outside_window");
    const profile = profiles.find(
      (p) => p.partner === m.partner && p.profile === m.profile && p.operation === m.operation,
    );
    if (!profile) return report("unsupported_profile");
    if (createHash("sha256").update(data, "utf8").digest("hex") !== m.sha256)
      return report("digest_mismatch");
    return report(profile.check(readEvidenceJson(data), m));
  } catch {
    return report("invalid_input");
  }
}
