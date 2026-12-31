import { createHmac, randomBytes } from "node:crypto";
import {
  annualCareSchema,
  annualCare,
  confirmedAnnualInputs,
  annualEligibility,
  type GpRequest,
} from "./annual-handoff";
import type { CheckPart } from "./verify/grounding";
import type { TurnRecord } from "./runs";
import type { AnnualRerunInputs } from "./annual-handoff";
import { annualProvenance } from "./annual-revisions";

// Do not add household details to the journal. Without a configured shared key,
// a restart invalidates old proofs and requires a fresh comparison. Production
// must set GP_HANDOFF_SECRET: without it no annual proofs are issued and every
// rerun is refused rather than trusting a per-process fallback that differs
// between instances and restarts.
const localKey = randomBytes(32);
function handoffKey(): string | Buffer | null {
  const configured = process.env.GP_HANDOFF_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return localKey;
}
export function gpHandoffSecretConfigured(): boolean {
  return Boolean(process.env.GP_HANDOFF_SECRET?.trim());
}
function sourceInputs(parts: readonly CheckPart[]) {
  // Presentation frames may accompany one authoritative tool result. Ignore
  // those frames; reject a second or unrelated tool observation outright.
  const calls = parts.filter((p) => p.type.startsWith("tool-"));
  if (calls.length !== 1 || calls[0].type !== "tool-planMedicalYear") return null;
  return confirmedAnnualInputs({
    tool: "planMedicalYear",
    inputs: (calls[0].output as { inputs?: unknown } | undefined)?.inputs,
  });
}
export function annualProof(turnId: string, parts: readonly CheckPart[]) {
  const inputs = sourceInputs(parts);
  if (!inputs) return undefined;
  const key = handoffKey();
  if (key === null) return undefined;
  return createHmac("sha256", key)
    .update(JSON.stringify([turnId, inputs]))
    .digest("hex");
}

export function verifiedAnnualRequest(
  chatId: string,
  request: GpRequest,
  turn: TurnRecord | null,
  parts: readonly CheckPart[],
) {
  // Read the bound origin anew: a later revision can finish while this request
  // is waiting for its source journal. Never accept a stale in-memory lineage.
  const annual = turn ? annualProvenance(turn.turnId) : null;
  const proof = turn ? annualProof(turn.turnId, parts) : undefined;
  if (
    !turn?.ok ||
    turn.aborted ||
    !turn.figures ||
    turn.chatId !== chatId ||
    turn.turnId !== request.source ||
    // This turn's annual row names the request that *created* this source.
    // The new typed user message has a new UUID and may select a new pair;
    // only its source ownership and the next event revision are inherited.
    // Reused UUIDs and already-claimed revisions are rejected atomically below.
    (annual !== null && (annual.chatId !== chatId || request.revision !== annual.revision + 1)) ||
    !annualEligibility(turn.rows, request.ids) ||
    // No proof (including production without a configured shared secret) is
    // always rejected: two undefined values must never compare as a match.
    !proof ||
    turn.annualProof !== proof ||
    (annual === null && request.revision !== 0)
  )
    return null;
  if (
    !request.ids.every((id) =>
      turn.rows.some(
        (row) => row.productId === id && row.category === "medical" && row.finePrintCatch?.trim(),
      ),
    )
  )
    return null;
  const inputs = sourceInputs(parts);
  if (!inputs) return null;
  // Omitting the optional chronic-medicine amount is valid, but the proof
  // never interprets that omission as zero spend.
  for (const field of ["chronicMonthlyZar", "admissionsPerYear"] as const) {
    if (inputs[field] !== undefined && inputs[field] !== request.care[field]) return null;
  }
  // Only the explicit GP/specialist edits may change. Chronic and admission
  // assumptions must equal the authenticated tool output, not a client echo.
  for (const [field, value] of Object.entries(request.care)) {
    if (
      field !== "gpVisitsPerYear" &&
      field !== "specialistVisitsPerYear" &&
      inputs[field as keyof AnnualRerunInputs] !== value
    )
      return null;
  }
  // The client declares only GP and specialist changes. Every other pricing
  // input comes from the authenticated journal observation, never chat text.
  const care = annualCareSchema.safeParse({ ...annualCare(inputs), ...request.care });
  if (!care.success) return null;
  return confirmedAnnualInputs({ tool: "planMedicalYear", inputs: { ...inputs, ...care.data } });
}
