import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { after } from "next/server";
import { pipeJsonRender } from "@json-render/core";
import { uiCatalog } from "@/lib/catalog";
import { isSafeId, journalRun, openRunJournal, type RunChunk } from "@/lib/runs";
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

  const body = (await req.json().catch(() => null)) as
    | { id?: unknown; messages?: unknown }
    | null;
  if (!isSafeId(body?.id)) {
    return Response.json({ error: "A chat id is required." }, { status: 400 });
  }
  const messages = Array.isArray(body?.messages) ? (body.messages as UIMessage[]) : [];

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

  // The id is minted here so the journal, the browser and the decision endpoint all name
  // the same turn. Without it the client invents its own id and no lock can be checked.
  const uiStream = toUIMessageStream({
    stream: result.fullStream,
    tools,
    originalMessages: messages,
    generateMessageId: () => crypto.randomUUID(),
  });

  // The browser and the journal read the same frames. The run is recorded even if the
  // tab closes halfway, and the log is what the resume endpoint replays and what the
  // decision endpoint checks a lock against.
  const journal = await openRunJournal(body.id);
  const [toBrowser, toJournal] = pipeJsonRender(uiStream).tee();
  const recording = journalRun(journal, toJournal as ReadableStream<RunChunk>);
  after(async () => {
    try {
      await recording;
    } catch (error) {
      console.error("run journal failed", error);
    }
  });

  return createUIMessageStreamResponse({ stream: toBrowser });
}
