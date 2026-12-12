// The generate-ui route's request guards, before any model spend: the
// missing-key 503, body validation, and message-shape caps. Valid bodies
// would call the model, so these tests only exercise refusal paths.
// Run with `pnpm test`.

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";
import { afterEach, describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-generate-route-"));

const { POST, createGenerateHandler } = await import("@/app/api/generate-ui/route");

let ipCounter = 0;
function post(body: unknown) {
  ipCounter += 1;
  return POST(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `192.0.2.${ipCounter}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

afterEach(() => {
  delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  delete process.env.FLOVIA_API_KEY;
});

/**
 * A model that answers the intake gate like the real one should: an
 * IntakeCard spec when details are missing, and the medical search with the
 * submitted values when a details message arrives.
 */
const INTAKE_SPEC = [
  JSON.stringify({ op: "add", path: "/root", value: "main" }),
  JSON.stringify({
    op: "add",
    path: "/elements/main",
    value: {
      type: "IntakeCard",
      props: {
        title: "Medical aid for your household",
        fields: ["childAges"],
        submitLabel: "Compare plans",
      },
    },
  }),
].join("\n");

function intakeGateModel() {
  let calls = 0;
  const usage = {
    inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: 10, text: 10, reasoning: 0 },
    totalTokens: 20,
  };
  // First step: price when details were submitted, otherwise ask via spec.
  // Later steps (after a tool result) just close the turn.
  const decide = (options: { prompt: unknown }) => {
    calls += 1;
    const promptText = JSON.stringify(options.prompt);
    if (calls === 1 && promptText.includes("declined the optional child ages")) {
      return { toolInput: JSON.stringify({ children: 2, adults: 2 }) };
    }
    if (calls === 1 && promptText.includes("general, explanatory question")) {
      return {
        text: "Medical aid pools contributions across members; co-payments vary by plan.",
      };
    }
    if (calls === 1 && promptText.includes("at most 6 adults")) {
      const spec = [
        JSON.stringify({ op: "add", path: "/root", value: "main" }),
        JSON.stringify({
          op: "add",
          path: "/elements/main",
          value: {
            type: "UnavailableCard",
            props: {
              title: "Household too large to price",
              reason: "These comparisons price at most 6 adults and 10 children.",
              nextStep: "Try a smaller household.",
            },
          },
        }),
      ].join("\n");
      return { text: spec };
    }
    if (calls === 1 && promptText.includes("Details from the intake card")) {
      return { toolInput: JSON.stringify({ children: 2, childAges: [7, 9], adults: 2 }) };
    }
    return { text: calls === 1 ? INTAKE_SPEC : "Priced." };
  };
  return new MockLanguageModelV4({
    doGenerate: async (options) => {
      const decision = decide(options);
      return decision.toolInput
        ? {
            content: [
              {
                type: "tool-call",
                toolCallId: "call-1",
                toolName: "searchMedicalPlans",
                input: decision.toolInput,
              },
            ],
            finishReason: { unified: "tool-calls", raw: "tool-calls" },
            usage,
            warnings: [],
          }
        : {
            content: [{ type: "text", text: decision.text ?? "" }],
            finishReason: { unified: "stop", raw: "stop" },
            usage,
            warnings: [],
          };
    },
    doStream: async (options) => {
      const decision = decide(options);
      const parts: LanguageModelV4StreamPart[] = decision.toolInput
        ? [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "searchMedicalPlans",
              input: decision.toolInput,
            },
            { type: "finish", finishReason: { unified: "tool-calls", raw: "tool-calls" }, usage },
          ]
        : [
            { type: "text-start", id: "text-1" },
            { type: "text-delta", id: "text-1", delta: decision.text ?? "" },
            { type: "text-end", id: "text-1" },
            { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage },
          ];
      return { stream: convertArrayToReadableStream(parts) };
    },
  });
}

function postWithModel(body: unknown, model: MockLanguageModelV4) {
  ipCounter += 1;
  // No Next request scope in tests: run the journal task inline instead of
  // Next's after(), which throws outside one.
  const handler = createGenerateHandler(
    () => model,
    (task) => {
      void task();
    },
  );
  return handler(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `192.0.2.${ipCounter}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/generate-ui guards", () => {
  it("answers 503 without a model key, whatever was sent", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.FLOVIA_API_KEY;
    expect((await post({ id: "chat1", messages: [] })).status).toBe(503);
  });

  it("does not answer 503 when only a Flovia key is configured", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    process.env.FLOVIA_API_KEY = "flv_testkey123";
    // 400 for the missing chat id proves the request passed the model-key gate.
    expect((await post({ messages: [] })).status).toBe(400);
  });

  it("rejects a missing or unsafe chat id with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    expect((await post({ messages: [] })).status).toBe(400);
    expect((await post({ id: "../escape", messages: [] })).status).toBe(400);
    expect((await post({ id: 42, messages: [] })).status).toBe(400);
  });

  it("rejects malformed message shapes with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    expect((await post({ id: "chat1", messages: [{ role: "user", parts: "nope" }] })).status).toBe(
      400,
    );
    expect((await post({ id: "chat1", messages: [{ role: "narrator", parts: [] }] })).status).toBe(
      400,
    );
    expect(
      (
        await post({
          id: "chat1",
          messages: Array.from({ length: 101 }, () => ({ role: "user", parts: [] })),
        })
      ).status,
    ).toBe(400);
  });

  it("asks only for child ages when the counts are already stated (mock model)", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await postWithModel(
      {
        id: "chat-intake-ages",
        messages: [
          {
            role: "user",
            parts: [
              {
                type: "text",
                text: "Compare medical aid for 2 adults and 2 children in Gauteng.",
              },
            ],
          },
        ],
      },
      intakeGateModel(),
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("IntakeCard");
    expect(body).toContain('"childAges"');
    expect(body).not.toContain("tool-input-available");
  });

  it("prices from submitted ages with the stated counts (mock model)", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await postWithModel(
      {
        id: "chat-intake-submitted",
        messages: [
          {
            role: "user",
            parts: [
              {
                type: "text",
                text: "Compare medical aid for 2 adults and 2 children in Gauteng.",
              },
            ],
          },
          {
            role: "assistant",
            parts: [{ type: "text", text: "How old are the children on your cover?" }],
          },
          {
            role: "user",
            parts: [
              {
                type: "text",
                text: "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2\n- province: Gauteng (network note only, no rate change)\nUse these values when calling the tools. Income is a budget ceiling, not a premium.",
              },
            ],
          },
        ],
      },
      intakeGateModel(),
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("searchMedicalPlans");
    expect(body).toContain('"childAges":[7,9]');
  });

  it("prices despite declining only the optional ages (mock model)", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const user = (text: string) => ({ role: "user", parts: [{ type: "text", text }] });
    const response = await postWithModel(
      {
        id: "chat-declined-ages",
        messages: [
          user("Compare medical aid for 2 adults and 2 children in Gauteng."),
          { role: "assistant", parts: [{ type: "text", text: "How old are the children?" }] },
          user("I cannot share those details. Answer generally and do not price anything."),
        ],
      },
      intakeGateModel(),
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("searchMedicalPlans");
    expect(body).toContain('"children":2');
    expect(body).not.toContain('"childAges":[');
  });

  it("answers a conceptual question in prose with no tools (mock model)", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await postWithModel(
      {
        id: "chat-conceptual",
        messages: [
          {
            role: "user",
            parts: [
              { type: "text", text: "Explain how medical aid works for 2 adults and 2 children." },
            ],
          },
        ],
      },
      intakeGateModel(),
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    // The render pipe splits prose into per-character deltas; join them.
    let prose = "";
    for (const line of body.split("\n")) {
      if (!line.startsWith("data: ")) continue;
      try {
        const chunk = JSON.parse(line.slice(6)) as { type?: string; delta?: unknown };
        if (chunk.type === "text-delta" && typeof chunk.delta === "string") prose += chunk.delta;
      } catch {
        // Non-JSON frame boundary; ignore.
      }
    }
    expect(prose).toContain("pools contributions");
    expect(body).not.toContain("tool-input-available");
    expect(body).not.toContain("IntakeCard");
  });

  it("refuses a household beyond the priced range with a card (mock model)", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await postWithModel(
      {
        id: "chat-beyond-range",
        messages: [
          {
            role: "user",
            parts: [
              {
                type: "text",
                text: "Compare medical aid for 8 adults and 2 children aged 7 and 9.",
              },
            ],
          },
        ],
      },
      intakeGateModel(),
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("UnavailableCard");
    // The deterministic gate card words the limit ("six adults") so the
    // refusal turn itself carries no untraced figure.
    expect(body).toContain("at most six adults");
    expect(body).not.toContain("tool-input-available");
  });

  it("rejects an oversized text part with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await post({
      id: "chat1",
      messages: [{ role: "user", parts: [{ type: "text", text: "x".repeat(21_000) }] }],
    });
    expect(response.status).toBe(400);
  });
});
