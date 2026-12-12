// Flovia HTTP-boundary chaos: malformed, erroring, stalling and aborting
// provider responses against the single-text generation contract and the
// emulated tool loop. Every failure must surface as a bounded FloviaError
// (or a tool error result) that leaks neither the API key nor the input,
// and invalid/unknown tool calls from the provider must never execute.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { stepCountIs, streamText } from "ai";

import { FloviaError, floviaOperationId, generateFloviaText } from "@/lib/flovia";
import { createFloviaLanguageModel } from "@/lib/flovia-model";
import { tools } from "@/lib/tools";

const KEY = "flv_testkey123";
const SENTINEL = "SENTINELSECRETVALUE";

const config = (overrides = {}) => ({
  enabled: true,
  apiKey: KEY,
  model: "gpt-6-luna",
  timeoutMs: 5_000,
  ...overrides,
});

function okResponse(text) {
  return () =>
    new Response(
      JSON.stringify({
        id: "resp_1",
        status: "completed",
        model: "gpt-6-luna",
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
        usage: { input_tokens: 11, output_tokens: 7 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
}

function mockFetch(queue) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) throw new Error("unexpected fetch");
    return next(init);
  };
  return { calls, fetchFn };
}

async function catchError(promise) {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

const generate = (fetchFn, overrides) =>
  generateFloviaText({
    config: config(overrides),
    input: `UNIQUEINPUTSENTINEL`,
    operationId: floviaOperationId("chaos"),
    fetchFn,
  });

describe("flovia HTTP chaos", () => {
  it("a 500 with a sentinel in the body maps to a generic error without leaking it", async () => {
    const { fetchFn } = mockFetch([
      () => new Response(`plain failure ${SENTINEL}`, { status: 500 }),
    ]);
    const error = await catchError(generate(fetchFn));
    assert.ok(error instanceof FloviaError, String(error));
    assert.equal(error.status, 500);
    assert.ok(!error.message.includes(SENTINEL), "provider body sentinel leaked");
    assert.ok(!error.message.includes(KEY), "api key leaked");
    assert.ok(!error.message.includes("UNIQUEINPUTSENTINEL"), "input leaked");
  });

  it("a 429 JSON error keeps its code and status, still without leaking", async () => {
    const { fetchFn } = mockFetch([
      () =>
        new Response(
          JSON.stringify({ error: { code: "rate_limited", message: `slow down ${SENTINEL}` } }),
          {
            status: 429,
          },
        ),
    ]);
    const error = await catchError(generate(fetchFn));
    assert.ok(error instanceof FloviaError, String(error));
    assert.equal(error.code, "rate_limited");
    assert.equal(error.status, 429);
    assert.ok(!error.message.includes(SENTINEL));
    assert.ok(!error.message.includes(KEY));
  });

  it("a network throw becomes a bounded network_error, one attempt only", async () => {
    const { calls, fetchFn } = mockFetch([
      () => {
        throw new Error("socket hang up");
      },
    ]);
    const error = await catchError(generate(fetchFn));
    assert.ok(error instanceof FloviaError, String(error));
    assert.equal(error.code, "network_error");
    assert.equal(calls.length, 1);
  });

  it("a fetch that stalls past the timeout fails as timeout even if it later resolves", async () => {
    const slow = async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return okResponse("late")();
    };
    const { fetchFn } = mockFetch([slow]);
    const error = await catchError(generate(fetchFn, { timeoutMs: 40 }));
    assert.ok(error instanceof FloviaError, String(error));
    assert.equal(error.code, "timeout");
  });

  it("a caller abort mid-flight maps to aborted, not network_error", async () => {
    const controller = new AbortController();
    const hanging = async (init) => {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 250);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted by signal"));
        });
      });
      return okResponse("late")();
    };
    const { fetchFn } = mockFetch([hanging]);
    const promise = generateFloviaText({
      config: config(),
      input: "hi",
      operationId: floviaOperationId("chaos-abort"),
      fetchFn,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);
    const error = await catchError(promise);
    assert.ok(error instanceof FloviaError, String(error));
    assert.equal(error.code, "aborted");
  });

  it("truncated JSON at the model layer retries bounded then fails parse_failed", async () => {
    const truncated = () =>
      new Response('{"output":[{"type":"message","content":[{"text":"cut', { status: 200 });
    const { calls, fetchFn } = mockFetch([truncated, truncated, truncated, truncated]);
    const model = createFloviaLanguageModel(config(), fetchFn);
    const error = await catchError(
      model.doGenerate({
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        tools: [
          {
            type: "function",
            name: "searchMedicalPlans",
            inputSchema: { type: "object", properties: {} },
          },
        ],
        toolChoice: { type: "auto" },
      }),
    );
    assert.ok(error && typeof error === "object", "expected rejection");
    assert.equal(error.code, "parse_failed");
    assert.equal(calls.length, 3, "retry is bounded at three attempts");
  });

  it("invalid tool arguments from the provider never execute the tool successfully", async () => {
    const { fetchFn } = mockFetch([
      okResponse(
        JSON.stringify({
          toolCalls: [{ toolName: "searchMedicalPlans", input: { children: "many" } }],
        }),
      ),
      okResponse(JSON.stringify({ text: "That did not work." })),
      okResponse(JSON.stringify({ text: "That did not work." })),
    ]);
    const model = createFloviaLanguageModel(config(), fetchFn);
    const result = streamText({
      model,
      system: "You are Tru.",
      messages: [{ role: "user", content: "Compare medical aid" }],
      tools,
      stopWhen: stepCountIs(3),
    });
    const parts = [];
    try {
      for await (const part of result.fullStream) parts.push(part);
    } catch {
      // A thrown stream error is also a closed failure; assertions below
      // only require that no successful tool output was produced.
    }
    const successfulToolResults = parts.filter(
      (p) => p.type === "tool-result" && JSON.stringify(p).includes("options"),
    );
    assert.equal(successfulToolResults.length, 0, JSON.stringify(parts.map((p) => p.type)));
  });

  it("an unknown tool call from the provider never loops or executes", async () => {
    const { calls, fetchFn } = mockFetch([
      okResponse(JSON.stringify({ toolCalls: [{ toolName: "bookFlight", input: {} }] })),
      okResponse(JSON.stringify({ text: "I cannot book flights." })),
      okResponse(JSON.stringify({ text: "I cannot book flights." })),
    ]);
    const model = createFloviaLanguageModel(config(), fetchFn);
    const result = streamText({
      model,
      system: "You are Tru.",
      messages: [{ role: "user", content: "Book a flight" }],
      tools,
      stopWhen: stepCountIs(3),
    });
    const parts = [];
    try {
      for await (const part of result.fullStream) parts.push(part);
    } catch {
      // Closed failure is acceptable; execution is not.
    }
    assert.ok(
      !parts.some((p) => p.type === "tool-result"),
      `unknown tool produced a result: ${JSON.stringify(parts.map((p) => p.type))}`,
    );
    assert.ok(calls.length <= 3, "bounded steps");
  });
});
