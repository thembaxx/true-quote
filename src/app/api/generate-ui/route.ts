import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { pipeJsonRender } from "@json-render/core";
import { uiCatalog } from "@/lib/catalog";
import { tools } from "@/lib/tools";
import { SYSTEM_RULES } from "@/lib/system-prompt";

export const maxDuration = 60;

export async function POST(req: Request): Promise<Response> {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json(
      { error: "Comparisons need GOOGLE_GENERATIVE_AI_API_KEY on the server." },
      { status: 503 },
    );
  }

  const { messages }: { messages: UIMessage[] } = await req.json();

  // Gemini retires model IDs for new API keys without notice (2.5 Flash now 404s for
  // keys created after the cut-over), so the ID is overridable from the environment.
  const modelId = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

  const result = streamText({
    model: google(modelId),
    system: `${SYSTEM_RULES}\n\n${uiCatalog.prompt()}`,
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: stepCountIs(8),
  });

  const uiStream = toUIMessageStream({ stream: result.fullStream, tools });

  return createUIMessageStreamResponse({
    stream: pipeJsonRender(uiStream),
  });
}
