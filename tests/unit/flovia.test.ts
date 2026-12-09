// The Flovia fallback: config gating, the single-text HTTP contract, the
// emulated SDK tool loop, and the selector chain behind the Gemini models.
// Every fetch is a mock queue; no network, no key material beyond a fake one.
// Run with `pnpm test`.
import { stepCountIs, streamText } from "ai";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FLOVIA_TIMEOUT_MS,
  FloviaError,
  MAX_FLOVIA_TIMEOUT_MS,
  floviaConfigFromEnv,
  floviaOperationId,
  generateFloviaText,
  type FloviaConfig,
} from "@/lib/flovia";
import {
  createFloviaLanguageModel,
  parseFloviaReply,
  serializeFloviaPrompt,
} from "@/lib/flovia-model";
import { createModelSelector, FLOVIA_STAGE } from "@/lib/model-fallback";
import { tools } from "@/lib/tools";

const KEY = "flv_testkey123";

function config(overrides: Partial<FloviaConfig> = {}): FloviaConfig {
  return { enabled: true, apiKey: KEY, model: "gpt-6-luna", timeoutMs: 5_000, ...overrides };
}

function okResponse(text: string, extra: Record<string, unknown> = {}): () => Response {
  return () =>
    new Response(
      JSON.stringify({
        id: "resp_1",
        status: "completed",
        model: "gpt-6-luna",
        output: [
          { type: "reasoning" },
          { type: "message", content: [{ type: "output_text", text }] },
        ],
        usage: { input_tokens: 11, output_tokens: 7 },
        ...extra,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Flovia-Generation-Id": "gen_1" },
      },
    );
}

function mockFetch(queue: Array<() => Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = async (url: string, init: RequestInit): Promise<Response> => {
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) throw new Error("unexpected fetch");
    return next();
  };
  return { calls, fetchFn };
}

function sentBody(init: RequestInit): Record<string, unknown> {
  return JSON.parse(String(init.body)) as Record<string, unknown>;
}

function sentHeaders(init: RequestInit): Headers {
  return new Headers(init.headers);
}

const gone = () => new Error("models/some-model is not found for API version v1beta");

describe("floviaConfigFromEnv", () => {
  it("stays off without a Flovia-shaped key", () => {
    expect(floviaConfigFromEnv({}).enabled).toBe(false);
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: "" }).enabled).toBe(false);
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: "sk-someone-elses-key" }).enabled).toBe(false);
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: "sk-someone-elses-key" }).apiKey).toBeNull();
  });

  it("enables with a trimmed flv_ key and sane defaults", () => {
    const parsed = floviaConfigFromEnv({ FLOVIA_API_KEY: `  ${KEY}  ` });
    expect(parsed).toEqual({
      enabled: true,
      apiKey: KEY,
      model: "gpt-6-luna",
      timeoutMs: DEFAULT_FLOVIA_TIMEOUT_MS,
    });
  });

  it("accepts only the offered models and bounds the timeout", () => {
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: KEY, FLOVIA_MODEL: "gpt-6.1-terra" }).model).toBe(
      "gpt-6.1-terra",
    );
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: KEY, FLOVIA_MODEL: "gpt-4o" }).model).toBe(
      "gpt-6-luna",
    );
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: KEY, FLOVIA_TIMEOUT_MS: "1000" }).timeoutMs).toBe(
      1000,
    );
    expect(
      floviaConfigFromEnv({ FLOVIA_API_KEY: KEY, FLOVIA_TIMEOUT_MS: "999999" }).timeoutMs,
    ).toBe(MAX_FLOVIA_TIMEOUT_MS);
    expect(floviaConfigFromEnv({ FLOVIA_API_KEY: KEY, FLOVIA_TIMEOUT_MS: "abc" }).timeoutMs).toBe(
      DEFAULT_FLOVIA_TIMEOUT_MS,
    );
  });
});

describe("floviaOperationId", () => {
  it("is stable for one exact request and moves only with the attempt", () => {
    const seed = "model\ninstructions\ninput";
    expect(floviaOperationId(seed)).toBe(floviaOperationId(seed));
    expect(floviaOperationId(seed, 1)).not.toBe(floviaOperationId(seed, 0));
    expect(floviaOperationId(seed)).toMatch(/^[A-Za-z0-9_.:-]{8,128}$/);
  });
});

describe("generateFloviaText", () => {
  it("posts one text generation with the operation header and no tools field", async () => {
    const { calls, fetchFn } = mockFetch([okResponse("hello")]);
    const result = await generateFloviaText({
      config: config(),
      instructions: "Be Tru.",
      input: "Compare medical aid",
      operationId: floviaOperationId("seed-1"),
      jsonObject: true,
      fetchFn,
    });
    expect(result.text).toBe("hello");
    expect(result.generationId).toBe("gen_1");
    expect(result.usage).toEqual({ inputTokens: 11, outputTokens: 7 });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.flovia.dev/openai/v1/responses");
    const headers = sentHeaders(calls[0].init);
    expect(headers.get("Authorization")).toBe(`Bearer ${KEY}`);
    expect(headers.get("Flovia-Operation-Id")).toBe(floviaOperationId("seed-1"));
    const body = sentBody(calls[0].init);
    expect(body).toMatchObject({
      model: "gpt-6-luna",
      input: "Compare medical aid",
      instructions: "Be Tru.",
      max_output_tokens: 8000,
      reasoning: { effort: "none" },
      text: { format: { type: "json_object" } },
    });
    expect(body).not.toHaveProperty("tools");
  });

  it("omits reasoning effort for the gpt-6.2 models that refuse none", async () => {
    const { calls, fetchFn } = mockFetch([okResponse("ok")]);
    await generateFloviaText({
      config: config({ model: "gpt-6.2-sol" }),
      input: "hi",
      operationId: floviaOperationId("seed-sol"),
      fetchFn,
    });
    expect(sentBody(calls[0].init)).not.toHaveProperty("reasoning");
  });

  it("joins every output_text part and reports an incomplete status", async () => {
    const { fetchFn } = mockFetch([
      () =>
        new Response(
          JSON.stringify({
            id: "resp_2",
            status: "incomplete",
            output: [
              { type: "reasoning", summary: [] },
              {
                type: "message",
                content: [
                  { type: "output_text", text: "first " },
                  { type: "output_text", text: "second" },
                ],
              },
            ],
          }),
          { status: 200 },
        ),
    ]);
    const result = await generateFloviaText({
      config: config(),
      input: "hi",
      operationId: floviaOperationId("seed-join"),
      fetchFn,
    });
    expect(result.text).toBe("first second");
    expect(result.incomplete).toBe(true);
  });

  it("maps a refusal to a FloviaError that leaks neither key nor input", async () => {
    const { fetchFn } = mockFetch([
      () =>
        new Response(
          JSON.stringify({
            error: { code: "insufficient_credits", message: "Nothing was generated or charged." },
          }),
          { status: 402 },
        ),
    ]);
    const error = await generateFloviaText({
      config: config(),
      input: "UNIQUEINPUTSENTINEL",
      operationId: floviaOperationId("seed-refused"),
      fetchFn,
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(FloviaError);
    expect(error).toMatchObject({ code: "insufficient_credits", executed: "no", status: 402 });
    expect((error as Error).message).not.toContain(KEY);
    expect((error as Error).message).not.toContain("UNIQUEINPUTSENTINEL");
  });

  it("never sends when disabled", async () => {
    const { calls, fetchFn } = mockFetch([]);
    await expect(
      generateFloviaText({
        config: config({ enabled: false, apiKey: null }),
        input: "hi",
        operationId: floviaOperationId("seed-off"),
        fetchFn,
      }),
    ).rejects.toMatchObject({ code: "not_configured" });
    expect(calls).toHaveLength(0);
  });
});

describe("serializeFloviaPrompt and parseFloviaReply", () => {
  const toolOptions = {
    prompt: [
      { role: "system" as const, content: "SYS" },
      { role: "user" as const, content: [{ type: "text" as const, text: "hello" }] },
    ],
    tools: [
      {
        type: "function" as const,
        name: "searchMedicalPlans",
        description: "Search",
        inputSchema: { type: "object" as const, properties: { children: { type: "number" } } },
      },
    ],
    toolChoice: { type: "auto" as const },
  };

  it("splits system from transcript and picks the tools phase", () => {
    const serialized = serializeFloviaPrompt(toolOptions);
    expect(serialized.instructions).toBe("SYS");
    expect(serialized.phase).toBe("tools");
    expect(serialized.input).toContain("hello");
    expect(serialized.input).toContain("searchMedicalPlans");
    expect(serialized.allowedTools).toEqual(new Set(["searchMedicalPlans"]));
  });

  it("picks the text phase for toolChoice none and once tool results exist", () => {
    expect(
      serializeFloviaPrompt({ ...toolOptions, toolChoice: { type: "none" as const } }).phase,
    ).toBe("text");
    const withResult = serializeFloviaPrompt({
      ...toolOptions,
      prompt: [
        ...toolOptions.prompt,
        {
          role: "tool" as const,
          content: [
            {
              type: "tool-result" as const,
              toolCallId: "call-1",
              toolName: "searchMedicalPlans",
              output: { type: "json" as const, value: { options: [] } },
            },
          ],
        },
      ],
    });
    expect(withResult.phase).toBe("text");
    expect(withResult.input).toContain("[TOOL_RESULT searchMedicalPlans call-1]");
  });

  it("parses tool calls, the text escape hatch, and refuses unknown tools", () => {
    const allowed = new Set(["searchMedicalPlans"]);
    expect(
      parseFloviaReply(
        '{"toolCalls":[{"toolName":"searchMedicalPlans","input":{"children":0}}]}',
        "tools",
        allowed,
        null,
      ),
    ).toEqual({
      kind: "tool-calls",
      calls: [{ toolName: "searchMedicalPlans", input: { children: 0 } }],
    });
    expect(
      parseFloviaReply('{"toolCalls":[],"text":"answer in prose"}', "tools", allowed, null),
    ).toEqual({ kind: "text", text: "answer in prose" });
    expect(() =>
      parseFloviaReply(
        '{"toolCalls":[{"toolName":"searchEverything","input":{}}]}',
        "tools",
        allowed,
        null,
      ),
    ).toThrow(expect.objectContaining({ code: "parse_failed" }));
    // Junk after the object (seen live from the alpha model) must not poison it.
    expect(
      parseFloviaReply(
        '{"toolCalls":[{"toolName":"searchMedicalPlans","input":{"children":0}}]} trailing junk }',
        "tools",
        allowed,
        null,
      ),
    ).toEqual({
      kind: "tool-calls",
      calls: [{ toolName: "searchMedicalPlans", input: { children: 0 } }],
    });
  });

  it("falls back to the raw reply in the text phase", () => {
    expect(parseFloviaReply("plain prose reply", "text", new Set(), null)).toEqual({
      kind: "text",
      text: "plain prose reply",
    });
    expect(parseFloviaReply('{"text":"wrapped"}', "text", new Set(), null)).toEqual({
      kind: "text",
      text: "wrapped",
    });
  });
});

describe("selector chain", () => {
  it("walks Gemini primary, Gemini fallback, then Flovia, then stays", () => {
    const selector = createModelSelector("gem-a", "gem-b", { flovia: true });
    expect(selector.current()).toBe("gem-a");
    expect(selector.noteError(gone())).toBe(true);
    expect(selector.current()).toBe("gem-b");
    expect(selector.noteError(gone())).toBe(true);
    expect(selector.current()).toBe(FLOVIA_STAGE);
    expect(selector.noteError(gone())).toBe(false);
    expect(selector.current()).toBe(FLOVIA_STAGE);
  });

  it("starts at Flovia for a Flovia-only deployment and dedupes stages", () => {
    const only = createModelSelector("gem-a", "gem-b", { flovia: true, startWithFlovia: true });
    expect(only.current()).toBe(FLOVIA_STAGE);
    const deduped = createModelSelector("same", "same", { flovia: true });
    expect(deduped.noteError(gone())).toBe(true);
    expect(deduped.current()).toBe(FLOVIA_STAGE);
  });
});

describe("Flovia language model", () => {
  it("doGenerate returns a tool-call content part in the tools phase", async () => {
    const { fetchFn } = mockFetch([
      okResponse(
        JSON.stringify({
          toolCalls: [{ toolName: "searchMedicalPlans", input: { children: 0, adults: 2 } }],
        }),
      ),
    ]);
    const model = createFloviaLanguageModel(config(), fetchFn);
    const result = await model.doGenerate({
      prompt: [{ role: "user", content: [{ type: "text", text: "unique-do-generate-case" }] }],
      tools: [
        {
          type: "function",
          name: "searchMedicalPlans",
          inputSchema: { type: "object", properties: { children: { type: "number" } } },
        },
      ],
      toolChoice: { type: "auto" },
    });
    expect(result.finishReason.unified).toBe("tool-calls");
    expect(result.content[0]).toMatchObject({
      type: "tool-call",
      toolName: "searchMedicalPlans",
      input: JSON.stringify({ children: 0, adults: 2 }),
    });
  });

  it("drives a real streamText tool loop against the local engines", async () => {
    const { calls, fetchFn } = mockFetch([
      okResponse(
        JSON.stringify({
          toolCalls: [{ toolName: "searchMedicalPlans", input: { children: 0, adults: 2 } }],
        }),
      ),
      okResponse(JSON.stringify({ text: "Options above." })),
    ]);
    const model = createFloviaLanguageModel(config(), fetchFn);
    const result = streamText({
      model,
      system: "You are Tru.",
      messages: [{ role: "user", content: "Compare medical aid for 2 adults, no children" }],
      tools,
      stopWhen: stepCountIs(8),
    });
    const parts: { type: string; toolName?: string; text?: string }[] = [];
    for await (const part of result.fullStream) parts.push(part);
    expect(
      parts.some((part) => part.type === "tool-call" && part.toolName === "searchMedicalPlans"),
    ).toBe(true);
    expect(
      parts.some((part) => part.type === "text-delta" && part.text?.includes("Options above.")),
    ).toBe(true);
    expect(calls).toHaveLength(2);
    // The second generation saw the executed tool result, cheapest row included.
    expect(String(sentBody(calls[1].init).input)).toContain("bonitas-bonstart-plus");
  });

  it("regenerates with a fresh operation id after an unusable reply, bounded", async () => {
    const good = mockFetch([
      okResponse("not json at all"),
      okResponse(
        JSON.stringify({
          toolCalls: [{ toolName: "searchMedicalPlans", input: { children: 1 } }],
        }),
      ),
    ]);
    const model = createFloviaLanguageModel(config(), good.fetchFn);
    const recovered = await model.doGenerate({
      prompt: [{ role: "user", content: [{ type: "text", text: "unique-retry-recover-case" }] }],
      tools: [
        {
          type: "function",
          name: "searchMedicalPlans",
          inputSchema: { type: "object", properties: {} },
        },
      ],
      toolChoice: { type: "auto" },
    });
    expect(recovered.content[0]).toMatchObject({ type: "tool-call" });
    expect(good.calls).toHaveLength(2);
    expect(sentHeaders(good.calls[0].init).get("Flovia-Operation-Id")).not.toBe(
      sentHeaders(good.calls[1].init).get("Flovia-Operation-Id"),
    );

    const bad = mockFetch([okResponse("nope"), okResponse("nope"), okResponse("nope")]);
    const stuck = createFloviaLanguageModel(config(), bad.fetchFn);
    await expect(
      stuck.doGenerate({
        prompt: [{ role: "user", content: [{ type: "text", text: "unique-retry-stuck-case" }] }],
        tools: [
          {
            type: "function",
            name: "searchMedicalPlans",
            inputSchema: { type: "object", properties: {} },
          },
        ],
        toolChoice: { type: "auto" },
      }),
    ).rejects.toMatchObject({ code: "parse_failed" });
    expect(bad.calls).toHaveLength(3);
  });
});
