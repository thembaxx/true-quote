// The provider-interface types live in @ai-sdk/provider, not the `ai`
// package's public surface. Type-only imports: nothing ships at runtime.
import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4Content,
  LanguageModelV4FinishReason,
  LanguageModelV4StreamPart,
  LanguageModelV4Usage,
} from "@ai-sdk/provider";
import {
  FloviaError,
  floviaOperationId,
  generateFloviaText,
  type FloviaConfig,
  type FloviaFetch,
} from "@/lib/flovia";

/**
 * Flovia behind the AI SDK's language-model interface, emulating the tool
 * loop that Flovia's single-text generation cannot do natively.
 *
 * `streamText` drives the loop: it calls the model, executes any tool calls
 * locally (the typed engines in `tools.ts`), then calls the model again with
 * the tool results in the prompt. Flovia has no tools field, so each step is
 * one text generation whose reply is a small JSON contract parsed here:
 *
 * - Tools step (no tool results yet, tools allowed): the model replies with
 *   `{"toolCalls":[…]}` — emitted as real tool-call stream parts for the SDK
 *   to execute — or with `{"text":…}` when the system rules say to answer
 *   without tools (intake, unavailable, prose), which covers the turns the
 *   route's `toolChoice: "none"` gate does not catch.
 * - Text step (tool results present, or `toolChoice: "none"`): the model
 *   replies with `{"text":…}` carrying the final reply the system rules
 *   specify, emitted as text stream parts. The deterministic spec builder
 *   still rebuilds priced cards from the actual tool results and remains the
 *   answer of record, so a flawed final text cannot invent a figure.
 *
 * A reply that does not parse is retried as a fresh generation (a new
 * operation id), at most `MAX_PARSE_ATTEMPTS` generations per step; a
 * completed-but-unusable reply is the one case worth paying for again.
 * Transport failures are never retried here — the operation id makes the
 * caller's retry of the same request safe and free.
 */

type Phase = "tools" | "text";

/**
 * Content/finish-reason aliases taken from the provider interface itself, so
 * they cannot drift from what `doGenerate` must return.
 */
type FloviaContent = LanguageModelV4Content;
type FloviaFinishReason = LanguageModelV4FinishReason;

export type FloviaReplyOutcome =
  | { kind: "tool-calls"; calls: { toolName: string; input: Record<string, unknown> }[] }
  | { kind: "text"; text: string };

const MAX_PARSE_ATTEMPTS = 3;

/** Completed-but-unusable replies per exact request, across calls in this process. */
const failedAttempts = new Map<string, number>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type FloviaWarning =
  | { type: "unsupported"; feature: string }
  | { type: "other"; message: string };

interface SerializedPrompt {
  instructions: string | undefined;
  input: string;
  phase: Phase;
  warnings: FloviaWarning[];
  allowedTools: Set<string>;
  onlyTool: string | null;
}

function partText(part: unknown, sawFile: { value: boolean }): string {
  if (!isRecord(part)) return String(part ?? "");
  switch (part.type) {
    case "text":
      return typeof part.text === "string" ? part.text : "";
    case "reasoning":
      return typeof part.text === "string" ? `[reasoning] ${part.text}` : "";
    case "file":
      sawFile.value = true;
      return `[file part omitted: ${typeof part.mediaType === "string" ? part.mediaType : "unknown"}]`;
    case "tool-call":
      return `[TOOL_CALL ${String(part.toolName ?? "")} ${String(part.toolCallId ?? "")}] ${JSON.stringify(part.input ?? null)}`;
    case "tool-result": {
      // V4 carries the result as `output: { type: "json" | "text" | …, value }`.
      const output = part.output;
      const isError =
        part.isError === true ||
        (isRecord(output) && typeof output.type === "string" && output.type.startsWith("error"));
      let rendered: string;
      if (isRecord(output) && output.type === "execution-denied") {
        rendered = `[execution denied${typeof output.reason === "string" ? `: ${output.reason}` : ""}]`;
      } else if (isRecord(output) && "value" in output) {
        rendered = JSON.stringify(output.value ?? null);
      } else if ("result" in part) {
        rendered = JSON.stringify(part.result ?? null);
      } else {
        rendered = JSON.stringify(output ?? null);
      }
      return `[TOOL_RESULT ${String(part.toolName ?? "")} ${String(part.toolCallId ?? "")}${isError ? " ERROR" : ""}] ${rendered}`;
    }
    default:
      return `[${String(part.type ?? "part")}] ${JSON.stringify(part) ?? String(part)}`;
  }
}

function hasToolResults(options: LanguageModelV4CallOptions): boolean {
  return options.prompt.some((message) => {
    if (typeof message.content === "string") return false;
    return message.content.some((part) => isRecord(part) && part.type === "tool-result");
  });
}

/**
 * The SDK prompt as Flovia text: system messages become `instructions`, the
 * rest a labelled transcript, plus the response contract for this step.
 * Exported for tests; the route never calls it directly.
 */
export function serializeFloviaPrompt(options: LanguageModelV4CallOptions): SerializedPrompt {
  const warnings: SerializedPrompt["warnings"] = [];
  for (const feature of [
    "temperature",
    "topP",
    "topK",
    "presencePenalty",
    "frequencyPenalty",
    "seed",
    "stopSequences",
  ] as const) {
    if (options[feature] !== undefined) warnings.push({ type: "unsupported", feature });
  }

  const sawFile = { value: false };
  const system: string[] = [];
  const lines: string[] = [];
  for (const message of options.prompt) {
    if (message.role === "system") {
      system.push(message.content);
      continue;
    }
    const text = Array.isArray(message.content)
      ? message.content.map((part) => partText(part, sawFile)).join("\n")
      : String(message.content ?? "");
    lines.push(`${message.role.toUpperCase()}: ${text}`);
  }
  if (sawFile.value) {
    warnings.push({
      type: "other",
      message: "Flovia fallback omits file parts; only text is sent.",
    });
  }

  const functionTools = (options.tools ?? []).filter(
    (tool): tool is Extract<typeof tool, { type: "function" }> => tool.type === "function",
  );
  const allowedTools = new Set(functionTools.map((tool) => tool.name));
  const onlyTool = options.toolChoice?.type === "tool" ? options.toolChoice.toolName : null;

  const toolChoiceNone = options.toolChoice?.type === "none";
  const phase: Phase =
    !toolChoiceNone && !hasToolResults(options) && functionTools.length > 0 ? "tools" : "text";

  let contract: string;
  if (phase === "tools") {
    const schemas = functionTools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
    contract = [
      "",
      "[AVAILABLE TOOLS]",
      JSON.stringify(schemas),
      "",
      "[RESPOND AS JSON ONLY]",
      "Reply with exactly one JSON object and nothing else. Either:",
      '{"toolCalls":[{"toolName":"<tool>","input":{...}}]}',
      "with argument values copied exactly from the transcript, never invented — or, when the system rules say to answer without calling a tool (a required detail is missing, the question cannot be priced, or plain prose):",
      '{"text":"<the complete final reply following the system rules>"}',
      onlyTool
        ? `Only the tool ${onlyTool} may be called.`
        : "Call each matching tool at most once per request part.",
    ].join("\n");
  } else {
    contract = [
      "",
      "[RESPOND AS JSON ONLY]",
      'Reply with exactly one JSON object and nothing else: {"text":"<the complete final reply following the system rules>"}',
      "Put the complete final reply in the text value, with no markdown fences around the JSON.",
    ].join("\n");
  }

  return {
    instructions: system.length ? system.join("\n\n") : undefined,
    input: `${["[TRANSCRIPT]", ...lines, "[/TRANSCRIPT]"].join("\n")}\n${contract}`,
    phase,
    warnings,
    allowedTools,
    onlyTool,
  };
}

/** The first balanced `{…}` span, so junk after the object cannot poison the parse. */
function firstJsonObjectSpan(raw: string): string | null {
  const start = raw.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < raw.length; i += 1) {
    const char = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return raw.slice(start, i + 1);
  }
  return null;
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const candidates = [trimmed];
  const span = firstJsonObjectSpan(trimmed);
  if (span && span !== trimmed) candidates.push(span);
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (isRecord(parsed)) return parsed;
    } catch {
      // Fall through to the sliced candidate, then to null.
    }
  }
  return null;
}

/**
 * One Flovia reply under this step's contract. A malformed tool contract is a
 * parse failure (the caller may regenerate); a malformed final text falls
 * back to the raw reply, because prose was always an acceptable final shape.
 */
export function parseFloviaReply(
  raw: string,
  phase: Phase,
  allowedTools: ReadonlySet<string>,
  onlyTool: string | null,
): FloviaReplyOutcome {
  const parsed = parseJsonObject(raw);

  if (parsed && Array.isArray(parsed.toolCalls)) {
    const calls: { toolName: string; input: Record<string, unknown> }[] = [];
    for (const entry of parsed.toolCalls) {
      if (!isRecord(entry) || typeof entry.toolName !== "string") {
        throw new FloviaError("Flovia reply contained a malformed tool call.", {
          code: "parse_failed",
          executed: "yes",
        });
      }
      if (!allowedTools.has(entry.toolName) || (onlyTool && entry.toolName !== onlyTool)) {
        throw new FloviaError(`Flovia reply called an unavailable tool: ${entry.toolName}.`, {
          code: "parse_failed",
          executed: "yes",
        });
      }
      let input: unknown = entry.input;
      if (typeof input === "string") {
        try {
          input = JSON.parse(input) as unknown;
        } catch {
          input = null;
        }
      }
      if (!isRecord(input)) {
        throw new FloviaError(`Flovia reply gave invalid input for ${entry.toolName}.`, {
          code: "parse_failed",
          executed: "yes",
        });
      }
      calls.push({ toolName: entry.toolName, input });
    }
    if (calls.length > 0) return { kind: "tool-calls", calls };
    if (typeof parsed.text === "string" && parsed.text) return { kind: "text", text: parsed.text };
    throw new FloviaError("Flovia reply called no tool and gave no text.", {
      code: "parse_failed",
      executed: "yes",
    });
  }

  if (parsed && typeof parsed.text === "string") return { kind: "text", text: parsed.text };
  if (phase === "text") return { kind: "text", text: raw };
  throw new FloviaError("Flovia reply was not the JSON tool contract.", {
    code: "parse_failed",
    executed: "yes",
  });
}

function usageOf(inputTokens: number | null, outputTokens: number | null): LanguageModelV4Usage {
  return {
    inputTokens: {
      total: inputTokens ?? undefined,
      noCache: inputTokens ?? undefined,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: {
      total: outputTokens ?? undefined,
      text: outputTokens ?? undefined,
      reasoning: undefined,
    },
  };
}

interface StepResult {
  outcome: FloviaReplyOutcome;
  usage: LanguageModelV4Usage;
  finishReason: FloviaFinishReason;
  warnings: SerializedPrompt["warnings"];
  operationId: string;
  responseId: string | null;
  generationId: string | null;
  status: string;
}

async function runStep(
  config: FloviaConfig,
  options: LanguageModelV4CallOptions,
  fetchFn: FloviaFetch | undefined,
): Promise<StepResult> {
  const serialized = serializeFloviaPrompt(options);
  const seed = `${config.model}\n${serialized.instructions ?? ""}\n${serialized.input}`;
  // Keyed by the operation hash, never the prompt itself: the cache would otherwise retain
  // full serialized transcripts (with the person's figures in them) in process memory.
  const attemptKey = floviaOperationId(seed, 0);
  let lastParseError: FloviaError | null = null;

  for (let attemptOffset = 0; attemptOffset < MAX_PARSE_ATTEMPTS; attemptOffset += 1) {
    const priorFailures = failedAttempts.get(attemptKey) ?? 0;
    const attempt = priorFailures + attemptOffset;
    const operationId = floviaOperationId(seed, attempt);
    const generation = await generateFloviaText({
      config,
      instructions: serialized.instructions,
      input: serialized.input,
      operationId,
      maxOutputTokens: options.maxOutputTokens,
      jsonObject: true,
      signal: options.abortSignal,
      fetchFn,
    });

    let outcome: FloviaReplyOutcome;
    try {
      outcome = parseFloviaReply(
        generation.text,
        serialized.phase,
        serialized.allowedTools,
        serialized.onlyTool,
      );
    } catch (error) {
      lastParseError =
        error instanceof FloviaError
          ? error
          : new FloviaError("Flovia reply could not be parsed.", {
              code: "parse_failed",
              executed: "yes",
            });
      if (failedAttempts.size > 512) failedAttempts.clear();
      failedAttempts.set(attemptKey, attempt + 1);
      continue;
    }

    failedAttempts.delete(attemptKey);
    const finishReason: FloviaFinishReason =
      outcome.kind === "tool-calls"
        ? { unified: "tool-calls", raw: "tool-calls" }
        : generation.incomplete
          ? { unified: "length", raw: generation.status }
          : { unified: "stop", raw: generation.status };
    return {
      outcome,
      usage: usageOf(generation.usage.inputTokens, generation.usage.outputTokens),
      finishReason,
      warnings: serialized.warnings,
      operationId,
      responseId: generation.responseId,
      generationId: generation.generationId,
      status: generation.status,
    };
  }

  throw (
    lastParseError ??
    new FloviaError("Flovia reply could not be parsed.", {
      code: "parse_failed",
      executed: "yes",
    })
  );
}

export function createFloviaLanguageModel(
  config: FloviaConfig,
  fetchFn?: FloviaFetch,
): LanguageModelV4 {
  const model: LanguageModelV4 = {
    specificationVersion: "v4",
    provider: "flovia",
    modelId: config.model,
    supportedUrls: {},
    async doGenerate(options) {
      const step = await runStep(config, options, fetchFn);
      const content: FloviaContent[] =
        step.outcome.kind === "tool-calls"
          ? step.outcome.calls.map((call, index) => ({
              type: "tool-call" as const,
              toolCallId: `${step.operationId}-${index}`,
              toolName: call.toolName,
              input: JSON.stringify(call.input),
            }))
          : [{ type: "text" as const, text: step.outcome.text }];
      return {
        content,
        finishReason: step.finishReason,
        usage: step.usage,
        warnings: step.warnings,
        request: { body: { model: config.model, operation_id: step.operationId } },
        response: { body: { id: step.responseId, status: step.status, model: config.model } },
      };
    },
    async doStream(options) {
      const step = await runStep(config, options, fetchFn);
      const parts: LanguageModelV4StreamPart[] = [
        { type: "stream-start", warnings: step.warnings },
      ];
      if (step.responseId) {
        parts.push({
          type: "response-metadata",
          id: step.responseId,
          modelId: config.model,
          timestamp: new Date(),
        });
      }
      if (step.outcome.kind === "text") {
        const id = "flovia-text-0";
        parts.push({ type: "text-start", id });
        if (step.outcome.text) parts.push({ type: "text-delta", id, delta: step.outcome.text });
        parts.push({ type: "text-end", id });
      } else {
        step.outcome.calls.forEach((call, index) => {
          const toolCallId = `${step.operationId}-${index}`;
          const input = JSON.stringify(call.input);
          parts.push(
            { type: "tool-input-start", id: toolCallId, toolName: call.toolName },
            { type: "tool-input-delta", id: toolCallId, delta: input },
            { type: "tool-input-end", id: toolCallId },
            { type: "tool-call", toolCallId, toolName: call.toolName, input },
          );
        });
      }
      parts.push({ type: "finish", finishReason: step.finishReason, usage: step.usage });

      const stream = new ReadableStream<LanguageModelV4StreamPart>({
        start(controller) {
          for (const part of parts) controller.enqueue(part);
          controller.close();
        },
      });
      return {
        stream,
        warnings: step.warnings,
        request: { body: { model: config.model, operation_id: step.operationId } },
        response: {
          headers: step.generationId ? { "Flovia-Generation-Id": step.generationId } : undefined,
        },
      };
    },
  };
  return model;
}
