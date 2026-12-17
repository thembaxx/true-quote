// Spend guard at the route: after the daily model cap is reached, a model
// turn returns 429 with an honest message while a complete deterministic
// intent still prices locally without touching the model factory.
import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-spend-route-"));
process.env.MODEL_TURNS_PER_DAY = "1";
delete process.env.MODEL_TURNS_PER_MONTH;
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
delete process.env.PAUSED_CATEGORIES;

const { createGenerateHandler } = await import("@/app/api/generate-ui/route");

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
  totalTokens: 2,
};
let factoryCalls = 0;
const model = new MockLanguageModelV4({
  doStream: async () => ({
    stream: convertArrayToReadableStream([
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: "A general answer." },
      { type: "text-end", id: "t1" },
      { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage },
    ]),
  }),
});
const pending: Promise<void>[] = [];
const handler = createGenerateHandler(
  () => {
    factoryCalls += 1;
    return model;
  },
  (task) => {
    pending.push(task());
  },
);

let seq = 0;
async function post(text: string) {
  const chatId = `spend-chat-${++seq}`;
  const before = factoryCalls;
  const response = await handler(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${150 + seq}`,
      },
      body: JSON.stringify({
        id: chatId,
        messages: [{ role: "user", parts: [{ type: "text", text }] }],
      }),
    }),
  );
  const body = await response.text();
  await Promise.allSettled(pending);
  pending.length = 0;
  return { status: response.status, body, factoryUsed: factoryCalls > before };
}

describe("spend guard at the route", () => {
  it("lets a complete deterministic intent price after the model cap is reached", async () => {
    const first = await post("Explain how medical aid works.");
    assert.equal(first.status, 200, first.body.slice(0, 200));
    assert.equal(first.factoryUsed, true, "first model turn spends the cap");
    const capped = await post("Explain how medical aid works.");
    assert.equal(capped.status, 429);
    assert.equal(capped.factoryUsed, false, "capped turn must not touch the model");
    const parsed = JSON.parse(capped.body) as { code?: string; error?: string };
    assert.equal(parsed.code, "model_spend_limited");
    assert.match(parsed.error ?? "", /rate tables/i);
    const deterministic = await post(
      "Compare medical aid for my household.\nDetails from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2",
    );
    assert.equal(deterministic.status, 200, deterministic.body.slice(0, 200));
    assert.equal(deterministic.factoryUsed, false, "deterministic path bypasses the cap");
  });
});
