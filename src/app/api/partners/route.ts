import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { store } from "@/lib/db";
import { priorities, type RoomView } from "@/lib/partner";
import { guardPostRequest, readJsonWithLimit } from "@/lib/request-guard";
import { createRateLimiter, clientIp } from "@/lib/rate-limit";

const limit = createRateLimiter({ limit: 90 });
const globalLimit = createRateLimiter({ limit: 600 });
const offer = z
  .object({
    name: z.string().min(1).max(160),
    provider: z.string().min(1).max(160),
    monthlyZar: z.number().nonnegative().max(100_000_000),
    finePrintCatch: z.string().max(1500).optional(),
    savedAt: z.number().int().nonnegative().max(8640000000000000),
  })
  .strict();
const key = z.string().regex(/^[a-f0-9]{64}$/);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), offers: z.array(offer).min(1).max(6) }).strict(),
  z.object({ action: z.literal("watch"), key }).strict(),
  z.object({ action: z.literal("end"), key }).strict(),
  z
    .object({
      action: z.literal("vote"),
      key,
      priority: z.string().refine((p) => !p || priorities.includes(p)),
      pick: z.number().int().min(0).max(5).nullable(),
    })
    .strict(),
]);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
type Row = {
  host: string;
  expires: number;
  offers: string;
  owner: string;
  partner: string;
  revision: number;
};
const headers = { "Cache-Control": "no-store" };
function room(hash: string) {
  const row = store()
    .prepare(
      "SELECT host,expires,offers,owner,partner,revision FROM partner_rooms WHERE (host=? OR guest=?) AND expires>?",
    )
    .get(hash, hash, Date.now()) as Row | undefined;
  if (!row) return null;
  const view: RoomView = {
    expires: row.expires,
    offers: JSON.parse(row.offers),
    owner: JSON.parse(row.owner),
    partner: JSON.parse(row.partner),
    revision: row.revision,
  };
  return { view, host: row.host === hash };
}
export async function POST(request: Request) {
  const denied = guardPostRequest(request);
  if (denied) return denied;
  if (!limit.allow(clientIp(request.headers)).allowed || !globalLimit.allow("global").allowed)
    return new Response(null, { status: 429 });
  const raw = await readJsonWithLimit(request, 24576);
  if (raw.status !== "ok")
    return new Response(null, { status: raw.status === "too-large" ? 413 : 400 });
  const parsed = body.safeParse(raw.value);
  if (!parsed.success) return new Response(null, { status: 400 });
  const input = parsed.data;
  const db = store();
  db.prepare("DELETE FROM partner_rooms WHERE expires<=?").run(Date.now());
  if (input.action === "start") {
    const host = randomBytes(32).toString("hex"),
      guest = randomBytes(32).toString("hex");
    const blank = JSON.stringify({ priority: "", pick: null });
    db.prepare(
      "INSERT INTO partner_rooms(host,guest,expires,offers,owner,partner) VALUES(?,?,?,?,?,?)",
    ).run(
      digest(host),
      digest(guest),
      Date.now() + 86400000,
      JSON.stringify(input.offers),
      blank,
      blank,
    );
    return Response.json({ host, guest }, { headers });
  }
  const hash = digest(input.key);
  const current = room(hash);
  if (!current) return new Response(null, { status: 410 });
  if (input.action === "end") {
    if (!current.host) return new Response(null, { status: 403 });
    db.prepare("DELETE FROM partner_rooms WHERE host=?").run(hash);
    return new Response(null, { status: 204 });
  }
  if (input.action === "vote") {
    if (input.pick !== null && input.pick >= current.view.offers.length)
      return new Response(null, { status: 400 });
    const result = db
      .prepare(
        current.host
          ? "UPDATE partner_rooms SET owner=?,revision=revision+1 WHERE host=? RETURNING revision"
          : "UPDATE partner_rooms SET partner=?,revision=revision+1 WHERE guest=? RETURNING revision",
      )
      .get(JSON.stringify({ priority: input.priority, pick: input.pick }), hash) as
      | { revision: number }
      | undefined;
    return result
      ? new Response(null, {
          status: 204,
          headers: { ...headers, "X-Room-Revision": String(result.revision) },
        })
      : new Response(null, { status: 410 });
  }
  // POST streaming keeps the room key out of request URLs. The SQLite revision
  // is shared across processes, so only actual changes travel to either screen.
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  function stop() {
    clearInterval(timer);
    request.signal.removeEventListener("abort", stop);
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let revision = -1;
      const until = Date.now() + 25000;
      function tick() {
        try {
          const record = room(hash);
          if (!record || Date.now() > until) {
            stop();
            controller.close();
            return;
          }
          if (record.view.revision !== revision) {
            revision = record.view.revision;
            controller.enqueue(encoder.encode(JSON.stringify(record.view) + "\n"));
          }
        } catch (err) {
          stop();
          controller.error(err);
        }
      }
      timer = setInterval(tick, 600);
      request.signal.addEventListener("abort", stop, { once: true });
      tick();
    },
    cancel: stop,
  });
  return new Response(stream, {
    headers: { ...headers, "Content-Type": "application/x-ndjson", "X-Accel-Buffering": "no" },
  });
}
