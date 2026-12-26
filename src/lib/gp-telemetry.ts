/**
 * Pilot telemetry for the adaptive GP view: one coarse event per plan
 * decision, per journey stage, and (server-side) per rerun verification
 * outcome. Allowlisted enums, counts and durations only - never question
 * text, figures, provider names or household detail. The route revalidates
 * every payload; this module exists so the client and the route share one
 * schema and one id derivation, and so a replayed send cannot double-count.
 */
import "@/lib/zod-jitless";
import { z } from "zod";
import { ANSWER_PLAN_REASONS, ANSWER_VIEWS } from "./answer-plan";
import { MAX_GP_VISITS } from "./engine/explore";

/** A day and a half: beyond this a timer is stale, not a measurement. */
const MAX_DURATION_MS = 36 * 60 * 60 * 1000;

export const gpTelemetrySchema = z.discriminatedUnion("event", [
  z.object({
    event: z.literal("plan"),
    turnId: z.string().min(1).max(64),
    chatId: z.string().min(1).max(64).optional(),
    reason: z.enum(ANSWER_PLAN_REASONS),
    view: z.enum(ANSWER_VIEWS).optional(),
  }),
  z.object({
    event: z.enum(["submitted", "completed", "send-failed"]),
    /** The turn the scenario lives on; the rerun turn references it as source. */
    turnId: z.string().min(1).max(64),
    chatId: z.string().min(1).max(64).optional(),
    requestId: z.uuid(),
    visits: z.number().int().min(0).max(MAX_GP_VISITS),
    revision: z.number().int().min(0).max(1_000_000),
    editMs: z.number().int().min(0).max(MAX_DURATION_MS).optional(),
    runMs: z.number().int().min(0).max(MAX_DURATION_MS).optional(),
  }),
]);

export type GpTelemetry = z.infer<typeof gpTelemetrySchema>;

/** Deterministic ids: a replayed page load cannot double-count a plan or a stage. */
export function gpTelemetryEventId(payload: GpTelemetry): string {
  return payload.event === "plan"
    ? `gp-plan:${payload.turnId}`
    : `gp:${payload.requestId}:${payload.event}`;
}

/** Fire-and-forget: telemetry never blocks or fails the reader's flow. */
export function sendGpTelemetry(payload: GpTelemetry): void {
  if (typeof fetch !== "function") return;
  void fetch("/api/gp-telemetry", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    /* Telemetry is best effort; a lost event must not surface as an error. */
  });
}
