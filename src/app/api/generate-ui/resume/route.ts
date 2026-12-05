import { readFile } from "node:fs/promises";
import { UI_MESSAGE_STREAM_HEADERS } from "ai";
import { isSafeId, streamFile, streamIsDone } from "@/lib/runs";

export const maxDuration = 60;

/**
 * How long a reconnect tails the journal. A route cannot outlive its platform limit, and
 * a stream cut off at the limit is an error rather than an end, so this waits just under
 * the 60 second budget above; a reload before the run ends still replays what exists.
 */
const POLL_MS = 100;
const MAX_WAIT_MS = 55_000;

/**
 * The resume endpoint `useChat({ resume: true })` reconnects to. It replays the frames
 * the server already wrote for this chat and then tails the run to its end, so a page
 * reload mid-answer loses nothing. A finished run returns 204 and the client restores
 * from its own saved messages.
 */
export async function GET(request: Request): Promise<Response> {
  const chatId = new URL(request.url).searchParams.get("id");
  if (!isSafeId(chatId)) return new Response(null, { status: 400 });

  const file = streamFile(chatId);
  try {
    await readFile(file);
  } catch {
    return new Response(null, { status: 204 });
  }
  if (await streamIsDone(chatId)) return new Response(null, { status: 204 });

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let offset = 0;
      const deadline = Date.now() + MAX_WAIT_MS;

      const close = (): void => {
        try {
          controller.close();
        } catch {
          // The client went away first, which is a normal end for a resumed stream.
        }
      };

      while (!request.signal.aborted) {
        try {
          const buffer = await readFile(file);
          if (buffer.byteLength > offset) {
            controller.enqueue(new Uint8Array(buffer.subarray(offset)));
            offset = buffer.byteLength;
          }
        } catch {
          close();
          return;
        }

        if ((await streamIsDone(chatId)) || Date.now() > deadline) {
          close();
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }
      close();
    },
  });

  return new Response(body, {
    headers: { ...UI_MESSAGE_STREAM_HEADERS, "cache-control": "no-store" },
  });
}
