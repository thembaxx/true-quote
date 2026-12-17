// The deterministic fast path at the route (plan 037 Stream B): a complete
// intent is priced by the local engines with NO model key configured and
// the model factory never invoked; a paused category answers with the
// digit-free gate card; an ambiguous ask falls through to the model path
// and meets the missing-key 503 instead of a guessed price.

import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-fastpath-"));
delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.FLOVIA_API_KEY;
delete process.env.PAUSED_CATEGORIES;

const { createGenerateHandler } = await import("@/app/api/generate-ui/route");
const { readTurnsFrom } = await import("@/lib/runs");
const { store } = await import("@/lib/db");

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
  totalTokens: 2,
};

let factoryCalls = 0;
const countingModel = new MockLanguageModelV4({
  doStream: async () => {
    return {
      stream: convertArrayToReadableStream([
        { type: "text-start", id: "t1" },
        { type: "text-delta", id: "t1", delta: "Priced by model." },
        { type: "text-end", id: "t1" },
        { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage },
      ]),
    };
  },
});
const pending: Promise<void>[] = [];
const handler = createGenerateHandler(
  () => {
    factoryCalls += 1;
    return countingModel;
  },
  (task) => {
    pending.push(task());
  },
);

let seq = 0;
async function post(texts: string[]) {
  const chatId = `fastpath-chat-${++seq}`;
  const before = factoryCalls;
  const started = Date.now();
  const res = await handler(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${100 + seq}`,
      },
      body: JSON.stringify({
        id: chatId,
        messages: texts.map((text) => ({ role: "user", parts: [{ type: "text", text }] })),
      }),
    }),
  );
  const body = await res.text();
  await Promise.allSettled(pending);
  pending.length = 0;
  const turn = readTurnsFrom(store()).find((t) => t.chatId === chatId);
  return {
    status: res.status,
    body,
    turn,
    factoryUsed: factoryCalls > before,
    elapsedMs: Date.now() - started,
  };
}

describe("deterministic fast path", () => {
  it("prices a complete intent with no model key and no model factory call", async () => {
    const r = await post([
      "Compare medical aid for my household.\nDetails from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2\nUse these values when calling the tools.",
    ]);
    assert.equal(r.status, 200, r.body.slice(0, 300));
    assert.equal(r.factoryUsed, false, "model factory must not be invoked");
    assert.equal(r.turn?.path, "deterministic");
    assert.equal(r.turn?.category, "medical");
    assert.equal(r.turn?.ok, true, "built spec verifies against the rate tables");
    assert.ok((r.turn?.figures ?? 0) > 0, "priced figures on the turn");
    assert.ok((r.turn?.rows.length ?? 0) > 0, "rate rows journalled for locks");
    assert.ok(typeof r.turn?.durationMs === "number", "answer duration recorded");
    assert.ok(r.elapsedMs < 2000, `local deterministic answer under 2s (took ${r.elapsedMs}ms)`);
  });

  it("prices a car-insurance ask naming the vehicle make on the deterministic path", async () => {
    const r = await post(["Car insurance for my Toyota Corolla worth R350 000, I am 41"]);
    assert.equal(r.status, 200, r.body.slice(0, 300));
    assert.equal(r.factoryUsed, false, "model factory must not be invoked");
    assert.equal(r.turn?.path, "deterministic");
    assert.equal(r.turn?.category, "insurance");
    assert.equal(r.turn?.ok, true);
    assert.ok((r.turn?.figures ?? 0) > 0, "priced figures on the turn");
    assert.ok((r.turn?.rows.length ?? 0) > 0, "rate rows journalled for locks");
  });

  it("a paused category answers with the gate card and prices nothing", async () => {
    process.env.PAUSED_CATEGORIES = "medical";
    try {
      const r = await post([
        "Compare medical aid for my household.\nDetails from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2",
      ]);
      assert.equal(r.status, 200, r.body.slice(0, 300));
      assert.ok(r.body.includes("UnavailableCard"), "paused surface uses UnavailableCard");
      assert.ok(r.body.includes("Temporarily unavailable"));
      assert.equal(r.factoryUsed, false);
      assert.equal(r.turn?.figures, 0);
      assert.equal(r.turn?.rows.length, 0);
    } finally {
      delete process.env.PAUSED_CATEGORIES;
    }
  });

  it("a follow-up correction cannot bypass a paused category", async () => {
    process.env.PAUSED_CATEGORIES = "medical";
    try {
      const r = await post([
        "Compare medical aid for 2 adults and 2 children aged 7 and 9.",
        "make that 3 adults",
      ]);
      assert.equal(r.status, 200, r.body.slice(0, 300));
      assert.ok(r.body.includes("Temporarily unavailable"), "pause applies to the continued ask");
      assert.equal(r.factoryUsed, false);
      assert.equal(r.turn?.figures, 0);
      assert.equal(r.turn?.rows.length, 0);
    } finally {
      delete process.env.PAUSED_CATEGORIES;
    }
  });

  it("an ambiguous amount falls through to the model path (503 without a key)", async () => {
    const r = await post(["personal loan R100 000 or R200 000 over 36 months"]);
    assert.equal(r.status, 503, "no guessed price and no silent model spend");
    assert.equal(r.factoryUsed, false);
  });
});
