import { open } from "node:fs/promises";
import { UI_MESSAGE_STREAM_HEADERS } from "ai";
import { clientIp, createRateLimiter, parseGlobalRateLimitPerMinute } from "@/lib/rate-limit";
import { ownerMatches, ownerTokenFrom } from "@/lib/chat-owner";
import { isSafeId, streamFile, streamIsDone } from "@/lib/runs";

export const maxDuration = 60;

/** Reconnects are cheap but unbounded polling is not: a generous per-connection cap. */
const limiter = createRateLimiter({ limit: 60 });

/** Instance-wide backstop, so rotated identities cannot hold unbounded tail streams. */
const globalLimiter = createRateLimiter({
  limit: parseGlobalRateLimitPerMinute(process.env.GLOBAL_RATE_LIMIT_PER_MINUTE),
});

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
 *
 * The file is opened once and read from the last offset, so a reconnect costs the bytes
 * that arrived since the last poll rather than the whole answer every 100 ms.
 */
export async function GET(request: Request): Promise<Response> {
  const decision = limiter.allow(clientIp(request.headers));
  if (!decision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(decision.retryAfterMs / 1000)) },
    });
  }
  const globalDecision = globalLimiter.allow("global");
  if (!globalDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
    });
  }
  const chatId = new URL(request.url).searchParams.get("id");
  if (!isSafeId(chatId)) return new Response(null, { status: 400 });
  // A denied caller sees the same empty answer as a finished run, revealing
  // nothing about whether a stream exists for someone else's chat.
  if (!ownerMatches(chatId, ownerTokenFrom(request))) return new Response(null, { status: 204 });

  const file = streamFile(chatId);
  let handle;
  try {
    handle = await open(file, "r");
  } catch {
    return new Response(null, { status: 204 });
  }
  if (await streamIsDone(chatId)) {
    await handle.close();
    return new Response(null, { status: 204 });
  }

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

      try {
        while (!request.signal.aborted) {
          try {
            const { size } = await handle.stat();
            const length = size - offset;
            if (length > 0) {
              const buffer = new Uint8Array(length);
              const { bytesRead } = await handle.read(buffer, 0, length, offset);
              if (bytesRead > 0) {
                controller.enqueue(buffer.subarray(0, bytesRead));
                offset += bytesRead;
              }
            }
          } catch {
            close();
            return;
          }

          if (offset > 0 && (await streamIsDone(chatId))) {
            close();
            return;
          }
          if (Date.now() > deadline) {
            close();
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        }
        close();
      } finally {
        await handle.close().catch(() => {});
      }
    },
  });

  return new Response(body, {
    headers: { ...UI_MESSAGE_STREAM_HEADERS, "cache-control": "no-store" },
  });
}
