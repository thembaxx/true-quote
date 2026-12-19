import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { UIMessage } from "ai";
import { readUIMessageStream, type UIMessageChunk } from "ai";
import { searchMedicalYear } from "@/lib/engine/medical";
import { openRunJournal, readTurn } from "@/lib/runs";
import { proposeDecision, confirmDecision, quoteSchema } from "@/lib/decisions";
import { readAnswerEvidence } from "@/lib/answer-evidence";
import { viewPolicy } from "@/lib/view-flags";
import { closeStore } from "@/lib/db";
import { createGenerateHandler } from "@/app/api/generate-ui/route";

const dir = await mkdtemp(join(tmpdir(), "gp-replay-"));
vi.stubEnv("DATA_DIR", dir);
vi.stubEnv("ADAPTIVE_GP_VIEW", "1");
vi.stubEnv("ADAPTIVE_GP_PERCENT", "100");
vi.stubEnv("PAUSED_CATEGORIES", "");
afterAll(async () => {
  closeStore();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});
const chatId = "gp-test";
const inputs = {
  adults: 2,
  children: 0,
  chronicMonthlyZar: 1234.56,
  maxMonthlyBudgetZar: 3456.78,
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 0,
  admissionsPerYear: 0,
  limit: 4,
};
const output = { inputs, ...searchMedicalYear(inputs) };
const part = {
  type: "tool-planMedicalYear" as const,
  toolCallId: "test",
  state: "output-available" as const,
  input: inputs,
  output,
};
async function record(turnId: string, abort = false) {
  const journal = await openRunJournal(chatId, { builderOnly: true, startRetention: false });
  await journal.push({ type: "start", messageId: turnId });
  await journal.push({
    type: "tool-input-available",
    toolName: "planMedicalYear",
    toolCallId: "test",
  });
  await journal.push({ type: "tool-output-available", toolCallId: "test", output });
  await journal.push({ type: abort ? "abort" : "finish" });
  await journal.end();
  return (await readTurn(turnId))!;
}
const pending: Promise<void>[] = [];
const post = createGenerateHandler(
  () => {
    throw Error("Unexpected model call");
  },
  (task) => pending.push(task()),
);
async function rerun(source: string, ids: string[], input = inputs, chat = chatId) {
  const body = {
    id: chat,
    messages: [
      {
        role: "user",
        parts: [{ type: "text", text: "Old request\n- adults: 5\n- chronicMonthlyZar: R765" }],
      },
      { role: "assistant", id: source, parts: [{ ...part, output: { ...output, inputs: input } }] },
      {
        role: "user",
        parts: [{ type: "text", text: "Recalculate the full medical aid year with 7 GP visits." }],
        metadata: {
          gpRequest: { source, ids, visits: 7, revision: 2, requestId: crypto.randomUUID() },
        },
      },
    ],
  };
  return post(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}
describe("recorded GP adjustments", () => {
  it("replays a real annual turn through the route, journal and decision checks", async () => {
    const source = await record("original");
    expect(source.ok).toBe(true);
    const ids = [source.rows[0].productId, source.rows[2].productId];
    const res = await rerun(source.turnId, ids);
    expect(res.status).toBe(200);
    const frames = (await res.text())
      .split("\n")
      .filter((l) => l.startsWith("data: {"))
      .map((l) => JSON.parse(l.slice(6)) as UIMessageChunk);
    await Promise.all(pending);
    let message: UIMessage | undefined;
    for await (const item of readUIMessageStream({
      stream: new ReadableStream({
        start(c) {
          for (const f of frames) c.enqueue(f);
          c.close();
        },
      }),
    }))
      message = item;
    expect(message).toBeDefined();
    const policy = viewPolicy(message!.parts);
    expect(policy).toMatchObject({
      builderOnly: true,
      adaptiveGp: true,
      rerun: { ids, visits: 7, revision: 2, source: "original" },
    });
    const browser = readAnswerEvidence({ parts: message!.parts, modelSpec: null });
    expect(browser.singleCall?.inputs).toEqual({ ...inputs, gpVisitsPerYear: 7 });
    const recorded = (await readTurn(message!.id))!;
    expect(recorded.ok).toBe(true);
    expect(browser.verified).toBe(true);
    expect(browser.offers.length).toBeGreaterThan(1);
    for (const offer of browser.offers)
      expect(recorded.rows).toContainEqual(expect.objectContaining(quoteSchema.parse(offer)));
    const quote = quoteSchema.parse(browser.offers[0]);
    const request = { chatId, turnId: recorded.turnId, quote };
    expect(
      await proposeDecision({ ...request, quote: { ...quote, monthlyZar: quote.monthlyZar + 1 } }),
    ).toMatchObject({ status: "blocked", code: "price_mismatch" });
    const proposal = await proposeDecision(request);
    if (proposal.status !== "proposed") throw Error(proposal.code);
    expect(await confirmDecision({ decisionId: proposal.decisionId, consent: true })).toMatchObject(
      { status: "bound", callbackRequested: false },
    );
    const { readEvents } = await import("@/lib/event-store");
    const verified = (await readEvents()).filter(
      (event) => event.name === "gp_rerun" && event.reason === "verified",
    );
    expect(verified).toHaveLength(1);
    expect(verified[0]).toMatchObject({ chatId, turnId: "original", visits: 7 });
    const raw = JSON.stringify(verified[0]);
    expect(raw).not.toContain("chronicMonthlyZar");
    expect(raw).not.toContain("1234.56");
  });
  it("rejects wrong chat, modified assumptions, dropped identity, aborts and rollback", async () => {
    const source = await record("original2");
    const ids = source.rows.slice(0, 2).map((o) => o.productId);
    expect((await rerun(source.turnId, ids, inputs, "different")).status).toBe(409);
    expect((await rerun(source.turnId, ids, { ...inputs, adults: 3 })).status).toBe(409);
    expect((await rerun(source.turnId, [ids[0], "unknown"])).status).toBe(409);
    const aborted = await record("aborted", true);
    expect(aborted.ok).toBe(false);
    expect((await rerun(aborted.turnId, ids)).status).toBe(409);
    vi.stubEnv("ADAPTIVE_GP_PERCENT", "0");
    expect((await rerun(source.turnId, ids)).status).toBe(409);
    vi.stubEnv("ADAPTIVE_GP_PERCENT", "100");
    vi.stubEnv("ADAPTIVE_GP_VIEW", "0");
    expect((await rerun(source.turnId, ids)).status).toBe(409);
    const { readEvents } = await import("@/lib/event-store");
    const rejected = (await readEvents()).filter((event) => event.name === "gp_rerun");
    expect(rejected.filter((event) => event.reason === "rejected-unverified")).toHaveLength(4);
    expect(rejected.filter((event) => event.reason === "rejected-unavailable")).toHaveLength(2);
  });
});
