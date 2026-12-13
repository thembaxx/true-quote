import type { LanguageModelV4, LanguageModelV4StreamPart } from "@ai-sdk/provider";

import type { FastToolName } from "@/lib/intent";

/**
 * The deterministic fast-path model: a LanguageModel that emits exactly
 * the tool calls the intent parser validated, then stops. It goes through
 * streamText like any model (the gate-card pattern), so the SDK executes
 * the real tools, the journal records the same tool-output chunks, and
 * builder primacy renders the same cards; it simply cannot deviate from
 * the parsed calls or spend a provider call. Step two answers with empty
 * text: the built spec, not model prose, is the reply.
 */
export interface DeterministicCall {
  tool: FastToolName;
  args: Record<string, unknown>;
}

const USAGE = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

export function createDeterministicToolModel(calls: readonly DeterministicCall[]): LanguageModelV4 {
  let steps = 0;
  const nextStep = (): DeterministicCall[] | null => {
    steps += 1;
    return steps === 1 ? [...calls] : null;
  };
  return {
    specificationVersion: "v4",
    provider: "true-quote-fast-path",
    modelId: "deterministic-intent",
    supportedUrls: {},
    doGenerate: async () => {
      const stepCalls = nextStep();
      if (!stepCalls) {
        return {
          content: [{ type: "text", text: "" }],
          finishReason: { unified: "stop", raw: "stop" },
          usage: USAGE,
          warnings: [],
        };
      }
      return {
        content: stepCalls.map((call, index) => ({
          type: "tool-call" as const,
          toolCallId: `fast-${index}`,
          toolName: call.tool,
          input: JSON.stringify(call.args),
        })),
        finishReason: { unified: "tool-calls", raw: "tool-calls" },
        usage: USAGE,
        warnings: [],
      };
    },
    doStream: async () => {
      const stepCalls = nextStep();
      const parts: LanguageModelV4StreamPart[] = [{ type: "stream-start", warnings: [] }];
      if (!stepCalls) {
        const id = "fast-text";
        parts.push(
          { type: "text-start", id },
          { type: "text-end", id },
          { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage: USAGE },
        );
      } else {
        stepCalls.forEach((call, index) => {
          const toolCallId = `fast-${index}`;
          const input = JSON.stringify(call.args);
          parts.push(
            { type: "tool-input-start", id: toolCallId, toolName: call.tool },
            { type: "tool-input-delta", id: toolCallId, delta: input },
            { type: "tool-input-end", id: toolCallId },
            { type: "tool-call", toolCallId, toolName: call.tool, input },
          );
        });
        parts.push({
          type: "finish",
          finishReason: { unified: "tool-calls", raw: "tool-calls" },
          usage: USAGE,
        });
      }
      return {
        stream: new ReadableStream<LanguageModelV4StreamPart>({
          start(controller) {
            for (const part of parts) controller.enqueue(part);
            controller.close();
          },
        }),
      };
    },
  } as LanguageModelV4;
}
