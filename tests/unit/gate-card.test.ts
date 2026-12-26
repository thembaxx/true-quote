// Deterministic gate cards: turns the gate has decided (missing details,
// unpriceable asks) emit their IntakeCard/UnavailableCard server-side
// without invoking the selected model at all, and the recorded turn stays
// clean (no figures, nothing lockable). Priced turns still use the model.
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { describe, it } from "vitest";

import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-gate-"));
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";

const { createGenerateHandler } = await import("@/app/api/generate-ui/route");
const { gateCardFor } = await import("@/lib/gate-card");
const { readTurnsFrom } = await import("@/lib/runs");
const { store } = await import("@/lib/db");

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
  totalTokens: 2,
};

let factoryCalls = 0;
let modelCalls = 0;
const countingModel = new MockLanguageModelV4({
  doStream: async () => {
    modelCalls += 1;
    return {
      stream: convertArrayToReadableStream([
        { type: "text-start", id: "t1" },
        { type: "text-delta", id: "t1", delta: "Priced." },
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
  const chatId = `gate-chat-${++seq}`;
  const before = { factoryCalls, modelCalls };
  const res = await handler(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${seq}`,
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
    factoryUsed: factoryCalls > before.factoryCalls,
    modelUsed: modelCalls > before.modelCalls,
  };
}

describe("deterministic gate cards", () => {
  for (const { label, prompt } of ENTRY_SUGGESTIONS) {
    it(label + " starts intake without supplying figures", async () => {
      const r = await post([prompt]);
      assert.doesNotMatch(prompt, /\d/);
      assert.match(r.body, /IntakeCard/);
      assert.equal(r.turn?.figures, 0);
      assert.equal(r.factoryUsed, false);
    });
  }

  it("missing child ages emit an IntakeCard without invoking the model", async () => {
    const r = await post(["Compare medical aid for 2 adults and 2 children in Gauteng."]);
    assert.equal(r.status, 200);
    assert.ok(r.body.includes("IntakeCard"), "IntakeCard emitted");
    assert.ok(r.body.includes("childAges"), "childAges field emitted");
    assert.ok(!r.body.includes("tool-input-available"), "no tool called");
    assert.equal(r.factoryUsed, false, "model factory must not be invoked");
    assert.equal(r.modelUsed, false);
    assert.equal(r.turn?.ok, true);
    assert.equal(r.turn?.figures, 0);
    assert.equal(r.turn?.rows.length, 0);
  });

  it("a network question emits the deterministic UnavailableCard", async () => {
    const r = await post(["Is Netcare in my network?"]);
    assert.equal(r.status, 200);
    assert.ok(r.body.includes("UnavailableCard"));
    assert.ok(r.body.includes("Hospital networks"));
    assert.equal(r.factoryUsed, false);
    assert.equal(r.turn?.figures, 0);
  });

  it("an oversized household names the limit in words, with no figures traced", async () => {
    const r = await post(["Price medical aid for 7 adults and 2 children"]);
    assert.equal(r.status, 200);
    assert.ok(r.body.includes("UnavailableCard"));
    assert.ok(r.body.includes("at most six adults and ten children"));
    assert.equal(r.factoryUsed, false);
    assert.equal(r.turn?.ok, true, "digit-free refusal copy keeps the turn verifiable");
  });

  it("a rent-to-own ask is refused deterministically, never priced as a loan", async () => {
    const r = await post(["Rent-to-own finance for a fridge for R15 000 over 24 months"]);
    assert.equal(r.status, 200);
    assert.ok(r.body.includes("UnavailableCard"));
    assert.ok(!r.body.includes("tool-input-available"));
    assert.equal(r.factoryUsed, false);
  });

  it("a priced turn still goes through the selected model", async () => {
    const r = await post([
      "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2\n- province: Gauteng\nUse these values when calling the tools.",
    ]);
    assert.equal(r.status, 200);
    assert.equal(r.factoryUsed, true);
    assert.equal(r.modelUsed, true);
  });

  it("gateCardFor priority: unpriceable beats missing, complete turns get no card", () => {
    assert.equal(
      gateCardFor({
        missing: ["childAges"],
        unpriceable: true,
        beyondRange: false,
        network: false,
        tools: ["searchMedicalPlans"],
      })?.kind,
      "unavailable",
    );
    assert.equal(
      gateCardFor({
        missing: [],
        unpriceable: false,
        beyondRange: false,
        network: false,
        tools: ["searchMedicalPlans"],
      }),
      null,
    );
    const intake = gateCardFor({
      missing: [
        "childAges",
        "adults",
        "children",
        "dateOfBirth",
        "province",
        "monthlyIncome",
        "sumInsured",
        "loanAmount",
        "loanTerm",
      ],
      unpriceable: false,
      beyondRange: false,
      network: false,
      tools: ["searchMedicalPlans"],
    });
    assert.equal(intake?.kind, "intake");
    if (intake?.kind === "intake")
      assert.equal(intake.fields.length, 8, "catalog caps fields at 8");
  });
});
