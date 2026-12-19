import { createHmac, randomBytes } from "node:crypto";
import { confirmedAnnualInputs, composeAnnualRerun, type GpRequest } from "./annual-handoff";
import type { CheckPart } from "./verify/grounding";
import type { TurnRecord } from "./runs";

// Do not add household details to the journal. Without a configured shared key,
// a restart invalidates old proofs and requires a fresh comparison.
const localKey = randomBytes(32);
function sourceInputs(parts: readonly CheckPart[]) {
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
  return createHmac("sha256", process.env.GP_HANDOFF_SECRET || localKey)
    .update(JSON.stringify([turnId, inputs]))
    .digest("hex");
}

export function verifiedAnnualRequest(
  chatId: string,
  request: GpRequest,
  turn: TurnRecord | null,
  parts: readonly CheckPart[],
) {
  if (
    !turn?.ok ||
    turn.aborted ||
    !turn.figures ||
    turn.chatId !== chatId ||
    turn.turnId !== request.source ||
    !turn.annualProof ||
    turn.annualProof !== annualProof(turn.turnId, parts)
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
  return inputs && composeAnnualRerun(inputs, request.visits);
}
