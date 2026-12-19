// Provider chaos: the model-error taxonomy crossed with selector stages,
// plus route-level stream failures observed through the handler factory.
// Only a model-gone error against the current stage retires it; quota,
// auth, server and network failures never do, a stale stage's late error
// retires nothing, and the terminal stage never moves. At the route, a
// failed stream records no lockable turn and the next request's stage
// proves whether retirement happened.
import { describe, it } from "vitest";

import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";

import { FLOVIA_STAGE, createModelSelector } from "@/lib/model-fallback";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-chaos-"));
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";

const { createGenerateHandler } = await import("@/app/api/generate-ui/route");
const { readTurnsFrom } = await import("@/lib/runs");
const { store } = await import("@/lib/db");

const gone404 = () =>
  Object.assign(new Error("model models/gemini-x not found"), { statusCode: 404 });
const goneByName = () => {
  const e = new Error("not found");
  e.name = "NoSuchModelError";
  return e;
};
const quota = () => Object.assign(new Error("quota exceeded"), { statusCode: 429 });
const auth = () => Object.assign(new Error("unauthorized"), { statusCode: 401 });
const server = () => Object.assign(new Error("internal error"), { statusCode: 500 });
const network = () => new Error("fetch failed");
const timeout = () => new Error("request timed out");

const STAGES = ["primary-model", "fallback-model", FLOVIA_STAGE];

/** A selector already advanced to stage index `at`, via honest retirements. */
function selectorAt(at, flovia = true) {
  const selector = createModelSelector("primary-model", "fallback-model", { flovia });
  for (let i = 0; i < at; i += 1) {
    assert.equal(selector.noteError(gone404(), STAGES[i]), true);
  }
  assert.equal(selector.current(), STAGES[at]);
  return selector;
}

const MATRIX = [
  [
    "model-gone (404 naming the model) retires the current stage, never the terminal",
    () => {
      for (let at = 0; at < STAGES.length; at += 1) {
        const selector = selectorAt(at);
        const retired = selector.noteError(gone404(), STAGES[at]);
        if (STAGES[at] === FLOVIA_STAGE) {
          assert.equal(retired, false);
          assert.equal(selector.current(), FLOVIA_STAGE);
        } else {
          assert.equal(retired, true);
          assert.equal(selector.current(), STAGES[at + 1]);
        }
      }
    },
  ],
  [
    "model-gone by error name (NoSuchModel) also retires, omitted stage means current",
    () => {
      const selector = selectorAt(0);
      assert.equal(selector.noteError(goneByName()), true);
      assert.equal(selector.current(), "fallback-model");
    },
  ],
  [
    "an APICallError-shaped 404 whose model-gone text lives in response.body retires",
    () => {
      const selector = selectorAt(0);
      const apiError = Object.assign(new Error("Not Found"), {
        name: "AI_APICallError",
        statusCode: 404,
        response: {
          status: 404,
          body: JSON.stringify({
            error: {
              code: 404,
              message: "models/gemini-2.5-flash is not found for API version v1beta",
              status: "NOT_FOUND",
            },
          }),
        },
      });
      assert.equal(selector.noteError(apiError), true);
      assert.equal(selector.current(), "fallback-model");
    },
  ],
  [
    "a wrapped cause chain still retires on the inner model-gone error",
    () => {
      const selector = selectorAt(0);
      const wrapped = new Error("stream failed", { cause: gone404() });
      assert.equal(selector.noteError(wrapped), true);
      assert.equal(selector.current(), "fallback-model");
      // A quota error wrapped the same way still does not retire.
      const selector2 = selectorAt(0);
      assert.equal(selector2.noteError(new Error("stream failed", { cause: quota() })), false);
      assert.equal(selector2.current(), "primary-model");
    },
  ],
  [
    "a stale stage's late model-gone error retires nothing further",
    () => {
      const selector = selectorAt(1);
      assert.equal(selector.noteError(gone404(), "primary-model"), false);
      assert.equal(selector.current(), "fallback-model");
      // And the current stage still retires normally afterwards.
      assert.equal(selector.noteError(gone404(), "fallback-model"), true);
      assert.equal(selector.current(), FLOVIA_STAGE);
    },
  ],
  [
    "quota, auth, server, network and timeout failures never retire any stage",
    () => {
      for (const make of [quota, auth, server, network, timeout]) {
        for (let at = 0; at < STAGES.length; at += 1) {
          const selector = selectorAt(at);
          assert.equal(
            selector.noteError(make(), STAGES[at]),
            false,
            `${make.name} at ${STAGES[at]}`,
          );
          assert.equal(selector.current(), STAGES[at]);
        }
      }
    },
  ],
  [
    "without Flovia configured the chain ends at the fallback model",
    () => {
      const selector = selectorAt(1, false);
      assert.equal(selector.current(), "fallback-model");
      assert.equal(selector.noteError(gone404(), "fallback-model"), false);
      assert.equal(selector.current(), "fallback-model");
    },
  ],
  [
    "a Flovia-only deployment starts and stays at the terminal stage",
    () => {
      const selector = createModelSelector("p", "f", {
        flovia: true,
        startWithFlovia: true,
      });
      assert.equal(selector.current(), FLOVIA_STAGE);
      assert.equal(selector.noteError(gone404(), FLOVIA_STAGE), false);
      assert.equal(selector.noteError(quota(), FLOVIA_STAGE), false);
    },
  ],
];

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
  totalTokens: 2,
};

let mode = "ok";
let stagesSeen = [];
const chaosModel = new MockLanguageModelV4({
  doStream: async ({ abortSignal }) => {
    if (mode === "stall") {
      return {
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue({ type: "text-start", id: "partial" });
            controller.enqueue({ type: "text-delta", id: "partial", delta: "Incomplete" });
            const stop = () => controller.error(abortSignal.reason);
            if (abortSignal.aborted) stop();
            else abortSignal.addEventListener("abort", stop, { once: true });
          },
        }),
      };
    }
    if (mode === "quota") {
      return {
        stream: new ReadableStream({
          start(controller) {
            controller.error(quota());
          },
        }),
      };
    }
    if (mode === "gone") {
      return {
        stream: new ReadableStream({
          start(controller) {
            controller.error(gone404());
          },
        }),
      };
    }
    if (mode === "bad-tool-args") {
      return {
        stream: convertArrayToReadableStream([
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "searchMedicalPlans",
            input: JSON.stringify({ children: "many" }),
          },
          { type: "finish", finishReason: { unified: "tool-calls", raw: "tool-calls" }, usage },
        ]),
      };
    }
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

const pending = [];
const handler = createGenerateHandler(
  (stage) => {
    stagesSeen.push(stage);
    return chaosModel;
  },
  (task) => {
    pending.push(task());
  },
);

let ipSeq = 0;
let chatSeq = 0;
async function generate(run = handler) {
  const chatId = `chaos-chat-${++chatSeq}`;
  const res = await run(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `198.51.100.${(ipSeq++ % 200) + 1}`,
      },
      body: JSON.stringify({
        id: chatId,
        messages: [{ role: "user", parts: [{ type: "text", text: "hello" }] }],
      }),
    }),
  );
  let streamError = false;
  try {
    await res.text();
  } catch {
    streamError = true;
  }
  await Promise.allSettled(pending);
  pending.length = 0;
  const turn = readTurnsFrom(store()).find((t) => t.chatId === chatId);
  return { chatId, status: res.status, streamError, turn };
}

const ROUTE_CASES = [
  [
    "a stalled provider times out and cannot leave a verified partial reply",
    async () => {
      const bounded = createGenerateHandler(
        () => chaosModel,
        (task) => {
          pending.push(task());
        },
        250,
      );
      mode = "stall";
      try {
        const failed = await generate(bounded);
        assert.equal(failed.status, 200);
        assert.equal(failed.turn?.ok, false);
        assert.equal(failed.turn.aborted, true);
      } finally {
        mode = "ok";
      }
      assert.equal((await generate()).turn?.ok, true);
    },
  ],
  [
    "a quota failure surfaces as a stream error, records no lockable turn, and does not retire the stage",
    async () => {
      stagesSeen = [];
      mode = "quota";
      const failed = await generate();
      assert.ok(failed.streamError || !failed.turn?.ok, "quota stream must not verify");
      assert.ok(!failed.turn?.ok, "quota turn must not be lockable evidence");
      mode = "ok";
      const recovered = await generate();
      assert.equal(recovered.status, 200);
      assert.equal(stagesSeen[0], stagesSeen[1], "quota must not retire the stage");
      assert.ok(recovered.turn?.ok, "recovery turn verifies");
    },
  ],
  [
    "a model-gone failure retires the stage for the next request",
    async () => {
      stagesSeen = [];
      mode = "gone";
      const failed = await generate();
      assert.ok(!failed.turn?.ok, "gone-model turn must not be lockable evidence");
      const beforeRetire = stagesSeen[0];
      mode = "ok";
      await generate();
      assert.notEqual(stagesSeen[1], beforeRetire, "next request must use the next stage");
    },
  ],
  [
    "invalid tool arguments price nothing instead of inventing inputs",
    async () => {
      mode = "bad-tool-args";
      const failed = await generate();
      // The SDK turns the schema failure into a tool error result and the
      // turn can still close; what must hold is that it carries no priced
      // evidence — no rows a lock could ever be proposed against.
      assert.ok(
        !failed.turn || failed.turn.rows.length === 0,
        "invalid tool args must not produce priced evidence",
      );
      mode = "ok";
    },
  ],
];

describe("provider chaos: selector taxonomy", () => {
  for (const [name, fn] of MATRIX) it(name, fn);
});

describe("provider chaos: route streams", () => {
  for (const [name, fn] of ROUTE_CASES) it(name, fn, 30_000);
});
