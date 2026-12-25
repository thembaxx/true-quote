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
  z
    .object({
      action: z.literal("start"),
      readOnly: z.boolean().optional(),
      blind: z.boolean().optional(),
      offers: z.array(offer).min(1).max(6),
    })
    .strict(),
  z.object({ action: z.literal("watch"), key }).strict(),
  z.object({ action: z.literal("end"), key }).strict(),
  z
    .object({
      action: z.literal("vote"),
      sequence: z.number().int().nonnegative().optional(),
      resolved: z.array(z.number().int().min(0).max(5)).max(6).optional(),
      approved: z.number().int().min(0).max(5).optional(),
      reactions: z
        .array(z.enum(["", "Interested", "Concerned", "Need details"]))
        .max(6)
        .optional(),
      comments: z.array(z.string().trim().max(300)).max(6).optional(),
      reviewed: z.array(z.number().int().min(0).max(5)).max(6).optional(),
      proposal: z
        .object({
          id: z.string().uuid(),
          text: z.string().trim().min(1).max(200),
          budget: z.number().int().min(0).max(1e10).optional(),
          expenses: z.number().int().min(0).max(1e10).optional(),
        })
        .strict()
        .optional(),
      accepted: z.string().uuid().optional(),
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
  const owner = JSON.parse(row.owner),
    partner = JSON.parse(row.partner);
  const partnerActive = Number((row.host === hash ? partner : owner).seen) > Date.now() - 45000;
  const readOnly = owner.readOnly === true;
  const blind = owner.blind === true;
  const changes = [...(owner.log ?? []), ...(partner.log ?? [])]
    .sort((a, b) => b.at - a.at)
    .slice(0, 12);
  delete owner.log;
  delete partner.log;
  owner.sequence ??= 0;
  partner.sequence ??= 0;
  delete owner.blind;
  delete owner.readOnly;
  delete owner.seen;
  delete partner.seen;
  const view: RoomView = {
    changes,
    blind,
    readOnly,
    partnerActive,
    expires: row.expires,
    offers: JSON.parse(row.offers),
    owner,
    partner,
    revision: row.revision,
  };
  return { view, host: row.host === hash };
}
export async function POST(request: Request) {
  const denied = guardPostRequest(request);
  if (denied) return denied;
  const clientDecision = limit.allow(clientIp(request.headers));
  if (!clientDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(clientDecision.retryAfterMs / 1000)) },
    });
  }
  const globalDecision = globalLimit.allow("global");
  if (!globalDecision.allowed) {
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(globalDecision.retryAfterMs / 1000)) },
    });
  }
  const raw = await readJsonWithLimit(request, 24576);
  if (raw.status !== "ok")
    return new Response(null, { status: raw.status === "too-large" ? 413 : 400 });
  const parsed = body.safeParse(raw.value);
  if (!parsed.success) return new Response(null, { status: 400 });
  const input = parsed.data;
  const db = store();
  db.prepare("DELETE FROM partner_rooms WHERE expires<=?").run(Date.now());
  if (input.action === "start") {
    const active = db.prepare("SELECT COUNT(*) AS count FROM partner_rooms").get() as
      | { count?: number }
      | undefined;
    if ((active?.count ?? 0) >= 2000) {
      return Response.json(
        { error: "Too many active review rooms right now. Try again shortly." },
        { status: 503, headers },
      );
    }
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
      JSON.stringify({
        priority: "",
        pick: null,
        readOnly: !!input.readOnly,
        blind: !input.readOnly && !!input.blind,
      }),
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
    if ((input.proposal?.budget === undefined) !== (input.proposal?.expenses === undefined))
      return new Response(null, { status: 400 });
    if (current.view.readOnly) return new Response(null, { status: 403 });
    if (input.pick !== null && input.pick >= current.view.offers.length)
      return new Response(null, { status: 400 });
    const other = current.host ? current.view.partner : current.view.owner;
    const mine = current.host ? current.view.owner : current.view.partner;
    if (input.sequence !== undefined && input.sequence !== mine.sequence)
      return new Response(null, { status: 409 });
    if (
      input.resolved?.some((i) => !input.comments?.[i]) ||
      (input.approved !== undefined &&
        (input.approved !== input.pick || !input.reviewed?.includes(input.approved)))
    )
      return new Response(null, { status: 400 });
    const by = current.host ? "Host" : "Partner";
    const what =
      input.approved !== mine.approved
        ? "Changed approval"
        : input.pick !== mine.pick
          ? "Changed pick"
          : input.priority !== mine.priority
            ? "Updated priority"
            : input.proposal?.id !== mine.proposal?.id
              ? "Changed proposal"
              : input.accepted !== mine.accepted
                ? "Changed agreement"
                : "Updated offer review";
    const log = [
      { by, what, at: Date.now() },
      ...(current.view.changes ?? []).filter((c) => c.by === by),
    ].slice(0, 6);

    if (
      (input.reactions?.length ?? 0) > current.view.offers.length ||
      (input.comments?.length ?? 0) > current.view.offers.length ||
      input.reviewed?.some((i) => i >= current.view.offers.length)
    )
      return new Response(null, { status: 400 });
    if (input.accepted && input.accepted !== other.proposal?.id && input.accepted !== mine.accepted)
      return new Response(null, { status: 409 });
    if (
      input.proposal &&
      input.proposal.id === mine.proposal?.id &&
      (input.proposal.text !== mine.proposal.text ||
        input.proposal.budget !== mine.proposal.budget ||
        input.proposal.expenses !== mine.proposal.expenses)
    )
      return new Response(null, { status: 409 });
    const result = db
      .prepare(
        current.host
          ? "UPDATE partner_rooms SET owner=?,revision=revision+1 WHERE host=? AND coalesce(json_extract(owner,'$.sequence'),0)=? RETURNING revision"
          : "UPDATE partner_rooms SET partner=?,revision=revision+1 WHERE guest=? AND coalesce(json_extract(partner,'$.sequence'),0)=? RETURNING revision",
      )
      .get(
        JSON.stringify({
          sequence: (mine.sequence ?? 0) + 1,
          log,
          resolved: input.resolved,
          approved: input.approved,
          blind: current.host ? current.view.blind : undefined,
          reactions: input.reactions,
          priority: input.priority,
          pick: input.pick,
          comments: input.comments,
          reviewed: input.reviewed,
          proposal:
            input.proposal && input.proposal.id !== mine.proposal?.id
              ? { ...input.proposal, id: crypto.randomUUID() }
              : input.proposal,
          accepted: input.accepted,
          seen: Date.now(),
        }),
        hash,
        mine.sequence ?? 0,
      ) as { revision: number } | undefined;
    return result
      ? new Response(null, {
          status: 204,
          headers: { ...headers, "X-Room-Revision": String(result.revision) },
        })
      : new Response(null, { status: 409 });
  }
  db.prepare(
    current.host
      ? "UPDATE partner_rooms SET owner=json_set(owner,'$.seen',?) WHERE host=?"
      : "UPDATE partner_rooms SET partner=json_set(partner,'$.seen',?) WHERE guest=?",
  ).run(Date.now(), hash);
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
      let active: boolean | undefined;
      const until = Date.now() + 25000;
      function tick() {
        try {
          const record = room(hash);
          if (!record || Date.now() > until) {
            stop();
            controller.close();
            return;
          }
          if (record.view.revision !== revision || active !== record.view.partnerActive) {
            active = record.view.partnerActive;
            revision = record.view.revision;
            if (
              record.view.blind &&
              (!record.view.owner.priority || !record.view.partner.priority)
            ) {
              const theirs = record.host ? record.view.partner : record.view.owner;
              theirs.priority = "";
            }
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
