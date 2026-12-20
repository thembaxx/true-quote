// GP pilot telemetry: only allowlisted enums, counts and durations are
// stored, no free text or figure value can enter the log, replayed sends
// cannot double-count a plan or a stage, and erasure reaches the events by
// the chat or turn they name.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-gp-telemetry-"));

const { POST } = await import("@/app/api/gp-telemetry/route");
const { readEvents } = await import("@/lib/event-store");
const { eraseChat } = await import("@/lib/erasure");
const { summarise } = await import("@/lib/events");
const { sendGpTelemetry } = await import("@/lib/gp-telemetry");
type AppEvent = import("@/lib/events").AppEvent;

let ip = 0;
function post(body: unknown) {
  ip += 1;
  return POST(
    new Request("http://localhost/api/gp-telemetry", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${ip}` },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/gp-telemetry", () => {
  it("stores a plan event with its reason and view and strips extra fields", async () => {
    const response = await post({
      event: "plan",
      turnId: "turn-plan-1",
      chatId: "chat-gp-1",
      reason: "explicit_gp_crossover",
      view: "pair",
      question: "PRIVATE PROMPT TEXT",
      monthlyZar: 1234,
    });
    expect(response.status).toBe(200);
    const event = (await readEvents()).find((row) => row.name === "gp_plan");
    expect(event).toMatchObject({
      id: "gp-plan:turn-plan-1",
      name: "gp_plan",
      turnId: "turn-plan-1",
      chatId: "chat-gp-1",
      reason: "explicit_gp_crossover",
      view: "pair",
    });
    const raw = JSON.stringify(event);
    expect(raw).not.toContain("PRIVATE PROMPT TEXT");
    expect(raw).not.toContain("1234");
  });
  it("stores the budget and checklist plan reasons and views", async () => {
    for (const [turnId, reason, view] of [
      ["turn-plan-budget", "budget_question", "inline"],
      ["turn-plan-checklist", "checklist_question", "checklist"],
    ] as const) {
      expect((await post({ event: "plan", turnId, reason, view })).status).toBe(200);
      const event = (await readEvents()).find((row) => row.turnId === turnId);
      expect(event).toMatchObject({ name: "gp_plan", reason, view });
    }
  });

  it("keeps one event per plan even when the same turn replays", async () => {
    for (let i = 0; i < 2; i++) {
      expect((await post({ event: "plan", turnId: "turn-plan-2", reason: "default" })).status).toBe(
        200,
      );
    }
    const plans = (await readEvents()).filter(
      (row) => row.name === "gp_plan" && row.turnId === "turn-plan-2",
    );
    expect(plans).toHaveLength(1);
  });

  it("stores journey stages under deterministic ids, so a replay cannot double-count", async () => {
    const requestId = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      expect(
        (
          await post({
            event: "submitted",
            turnId: "turn-journey-1",
            chatId: "chat-gp-2",
            requestId,
            visits: 5,
            revision: 2,
            editMs: 4200,
          })
        ).status,
      ).toBe(200);
    }
    const submitted = (await readEvents()).filter(
      (row) => row.name === "gp_journey" && row.reason === "submitted",
    );
    expect(submitted).toHaveLength(1);
    expect(submitted[0]).toMatchObject({
      id: `gp:${requestId}:submitted`,
      requestId,
      visits: 5,
      revision: 2,
      editMs: 4200,
    });

    await post({
      event: "completed",
      turnId: "turn-journey-1",
      requestId,
      visits: 5,
      revision: 2,
      runMs: 1800,
    });
    await post({
      event: "send-failed",
      turnId: "turn-journey-1",
      requestId,
      visits: 5,
      revision: 2,
    });
    const stages = (await readEvents())
      .filter((row) => row.name === "gp_journey")
      .map((row) => row.reason)
      .sort();
    expect(stages).toEqual(["completed", "send-failed", "submitted"]);
  });

  it("rejects malformed bodies, unknown enums, unsafe ids and out-of-range values", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect(
      (await post({ event: "plan", turnId: "turn-1", reason: "make-up-a-reason" })).status,
    ).toBe(400);
    expect(
      (await post({ event: "plan", turnId: "turn-1", reason: "default", view: "rocket" })).status,
    ).toBe(400);
    expect((await post({ event: "plan", turnId: "../escape", reason: "default" })).status).toBe(
      400,
    );
    expect(
      (
        await post({
          event: "submitted",
          turnId: "turn-1",
          requestId: "not-a-uuid",
          visits: 5,
          revision: 1,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post({
          event: "submitted",
          turnId: "turn-1",
          requestId: crypto.randomUUID(),
          visits: 99,
          revision: 1,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post({
          event: "submitted",
          turnId: "turn-1",
          requestId: crypto.randomUUID(),
          visits: 5,
          revision: 1,
          editMs: -1,
        })
      ).status,
    ).toBe(400);
  });

  it("erasure reaches plan and journey events by the chat they name", async () => {
    await post({
      event: "plan",
      turnId: "turn-erase-1",
      chatId: "chat-gp-erase",
      reason: "default",
    });
    await post({
      event: "submitted",
      turnId: "turn-erase-2",
      chatId: "chat-gp-erase",
      requestId: crypto.randomUUID(),
      visits: 4,
      revision: 0,
    });
    expect((await readEvents()).some((e) => e.chatId === "chat-gp-erase")).toBe(true);
    await eraseChat("chat-gp-erase");
    expect((await readEvents()).some((e) => e.chatId === "chat-gp-erase")).toBe(false);
  });
});

describe("sendGpTelemetry", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("posts the payload fire-and-forget and swallows failures", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    sendGpTelemetry({ event: "plan", turnId: "turn-send-1", reason: "default" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/gp-telemetry");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      event: "plan",
      turnId: "turn-send-1",
      reason: "default",
    });
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(() =>
      sendGpTelemetry({ event: "plan", turnId: "turn-send-2", reason: "default" }),
    ).not.toThrow();
    await Promise.resolve();
  });
});

describe("GP signals in summarise", () => {
  it("counts activations, stages, outcomes and durations", () => {
    const at = Date.now();
    const events = [
      {
        id: "p1",
        name: "gp_plan",
        at,
        turnId: "t1",
        reason: "explicit_gp_crossover",
        view: "pair",
      },
      { id: "p2", name: "gp_plan", at, turnId: "t2", reason: "default" },
      { id: "p3", name: "gp_plan", at, turnId: "t3", reason: "flag_off" },
      { id: "p4", name: "gp_plan", at, turnId: "t4", reason: "default" },
      { id: "p5", name: "gp_plan", at, turnId: "t5", reason: "default" },
      { id: "j1", name: "gp_journey", at, reason: "submitted", editMs: 1000 },
      { id: "j2", name: "gp_journey", at, reason: "submitted", editMs: 2000 },
      { id: "j3", name: "gp_journey", at, reason: "submitted", editMs: 9000 },
      { id: "j4", name: "gp_journey", at, reason: "submitted", editMs: 20000 },
      { id: "c1", name: "gp_journey", at, reason: "completed", runMs: 1500 },
      { id: "c2", name: "gp_journey", at, reason: "completed", runMs: 2500 },
      { id: "f1", name: "gp_journey", at, reason: "send-failed" },
      { id: "r1", name: "gp_rerun", at, reason: "verified" },
      { id: "r2", name: "gp_rerun", at, reason: "rejected-unverified" },
      { id: "r3", name: "gp_rerun", at, reason: "rejected-unavailable" },
    ] as AppEvent[];
    const gp = summarise(events).gp;
    expect(gp).toMatchObject({
      plans: 5,
      gpActivations: 1,
      journeysSubmitted: 4,
      journeysCompleted: 2,
      journeysSendFailed: 1,
      rerunsVerified: 1,
      rerunsRejected: 2,
      editMsP95: 20000,
      runMsMedian: 2000,
    });
  });

  it("reports null durations until the pilot has measured anything", () => {
    const gp = summarise([]).gp;
    expect(gp.plans).toBe(0);
    expect(gp.editMsP95).toBeNull();
    expect(gp.runMsMedian).toBeNull();
  });
});
