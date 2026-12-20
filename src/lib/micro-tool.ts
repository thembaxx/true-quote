import { compareGp, MAX_GP_VISITS } from "@/lib/engine/explore";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

type Premium = { productId: string; monthlyZar: number; category: string };

/**
 * A constrained "micro-tool" runtime: the model may emit a spec naming one of
 * these allowlisted tools plus its inputs, and the runtime renders the widget
 * and computes every figure through the named engine function. The model never
 * supplies a number; it only selects inputs and the tool id.
 *
 * Add a new tool here (and a renderer case in `MicroTool`) to extend the set.
 * Arbitrary JavaScript from the model is never executed.
 */

export type MicroToolId = "gp-compare";

export interface GpCompareInput {
  planA: string;
  planB: string;
  visits: number;
}

export interface GpCompareResult {
  first: number;
  second: number;
  switchAt: number | null;
  tie: number | null;
  initiallyHigher: string | null;
  identical: boolean;
}

export const MICRO_TOOL_LABELS: Record<MicroToolId, string> = {
  "gp-compare": "GP visit cost explorer",
};

export function runMicroTool(id: MicroToolId, input: GpCompareInput): GpCompareResult | null {
  if (id !== "gp-compare") return null;
  if (!Number.isInteger(input.visits) || input.visits < 0 || input.visits > MAX_GP_VISITS) {
    return null;
  }
  const planA = MEDICAL_PLANS.find((p) => p.id === input.planA);
  const planB = MEDICAL_PLANS.find((p) => p.id === input.planB);
  if (!planA || !planB) return null;
  const a: Premium = {
    productId: input.planA,
    monthlyZar: planA.principalMonthlyZar,
    category: "medical",
  };
  const b: Premium = {
    productId: input.planB,
    monthlyZar: planB.principalMonthlyZar,
    category: "medical",
  };
  const result = compareGp(a, b, input.visits);
  if (!result) return null;
  return {
    first: result.first,
    second: result.second,
    switchAt: result.switchAt,
    tie: result.tie,
    initiallyHigher: result.initiallyHigher,
    identical: result.identical,
  };
}

export { MAX_GP_VISITS };
