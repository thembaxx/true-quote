import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { firstYearCost, personalLinesPolicy } from "@/lib/engine/personal-lines";
import { assetIdentity, key } from "../personal-lines";
import type { OperationJournal } from "./journal";

const risk = assetIdentity.extend({ code: key });
const scenario = z.strictObject({
  run: key,
  partner: key,
  issuer: key,
  edition: key,
  catalog: key,
  riskRevision: key,
  start: z.iso.date(),
  scope: z.enum(["standalone", "bundle"]),
  assets: z.array(risk).min(1).max(50),
  requested: personalLinesPolicy.shape.assets,
  incidentRule: personalLinesPolicy.shape.incidentRule,
  frequency: z.enum(["monthly", "annual", "schedule"]),
});
export type Scenario = z.infer<typeof scenario>;
const bound = risk.extend({ item: key });
const application = z.strictObject({ application: key });
const attached = application.extend({ binding: bound });
const batchAck = z.strictObject({ status: z.literal("success") });
const mapping = application.extend({ bindings: z.array(bound).min(1).max(50) });
const quote = application.extend({
  status: z.literal("active"),
  edition: key,
  revision: key,
  bindings: z.array(bound).min(1).max(50),
  policy: personalLinesPolicy,
});
const confirmation = z.strictObject({
  observation: quote,
  annualCents: z.number().int().positive(),
  instalments: z.number().int().positive(),
  noLead: z.literal(true),
});

export type Write =
  | { step: "application"; scenario: Scenario }
  | { step: "risk"; application: string; asset: z.infer<typeof risk> }
  | { step: "batch"; application: string; assets: Scenario["assets"] }
  | { step: "quote"; application: string; bindings: z.infer<typeof bound>[] };

// Quote-only scripted boundary. No endpoint, credentials or generic operation.
export interface RehearsalAdapter {
  partner: string;
  issuer: string;
  edition: string;
  catalog: string;
  codes: Partial<Record<"car" | "building" | "contents", readonly string[]>>;
  prerequisitesMet: boolean;
  // Acknowledgement alone cannot identify a risk. This read must be backed
  // by a separate application-scoped mapping, never by request position.
  resolveBatch?(application: string, operationId: string, signal: AbortSignal): Promise<unknown>;
  write(id: string, operation: Write, signal: AbortSignal): Promise<unknown>;
  lookup(id: string, signal: AbortSignal): Promise<unknown>;
  verify(reference: string, signal: AbortSignal): Promise<unknown>;
}
type Stage = "preflight" | Write["step"] | "mapping" | "verify" | "closed";
type Reason =
  | "invalid_scenario"
  | "unsupported"
  | "prerequisites"
  | "changed_run"
  | "duplicate"
  | "outcome_unknown"
  | "unresolved_mapping"
  | "mismatch"
  | "invalid_response"
  | "not_current"
  | "unverified"
  | "cancelled"
  | "journal_error"
  | "passed";

function ordered<T extends { assetId: string }>(items: T[]) {
  return [...items].sort((a, b) => (a.assetId < b.assetId ? -1 : a.assetId > b.assetId ? 1 : 0));
}
function normalize(q: z.infer<typeof quote>) {
  return {
    ...q,
    bindings: ordered(q.bindings),
    policy: {
      ...q.policy,
      assets: ordered(q.policy.assets),
      price: { ...q.policy.price, items: ordered(q.policy.price.items) },
    },
  };
}
// Only keyed sets are unordered. Leave payments and all other arrays intact.
const canonicalQuote = quote
  .refine(
    (q) =>
      [q.bindings, q.policy.assets].every(
        (rows) => new Set(rows.map((r) => r.assetId)).size === rows.length,
      ) && new Set(q.bindings.map((b) => b.item)).size === q.bindings.length,
  )
  .transform(normalize);

// Bound the wait even if a scripted failure ignores cancellation. A timeout
// cannot establish that an already dispatched write did not happen.
async function waitForReply(signal: AbortSignal, send: () => Promise<unknown>) {
  signal.throwIfAborted();
  let stop: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    stop = () => reject(new Error("cancelled"));
    signal.addEventListener("abort", stop, { once: true });
  });
  try {
    return await Promise.race([cancelled, send()]);
  } finally {
    signal.removeEventListener("abort", stop!);
  }
}

// An explicit recovery re-reads previously reserved writes. Only operations
// never before reserved may be dispatched. No clock or source from JSON.
export async function rehearse(
  input: unknown,
  adapter: RehearsalAdapter,
  journal: OperationJournal,
  {
    now,
    signal: external,
    recover = false,
    timeoutMs = 12000,
  }: { now: () => number; signal?: AbortSignal; recover?: boolean; timeoutMs?: number },
) {
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = external ? AbortSignal.any([external, deadline]) : deadline;
  let stage: Stage = "preflight",
    writes = 0,
    lookups = 0,
    items = 0;
  const trace: Stage[] = [];
  function enter(next: Stage) {
    stage = next;
    trace.push(next);
  }
  function finish(reason: Reason) {
    return {
      source: "simulation" as const,
      displayEligible: false as const,
      stage,
      reason,
      trace,
      writes,
      lookups,
      items,
    };
  }
  enter("preflight");
  const parsed = scenario.safeParse(input);
  if (!parsed.success) return finish("invalid_scenario");
  const s = parsed.data;
  if (
    (s.assets.length === 1) !== (s.scope === "standalone") ||
    new Set(s.assets.map((a) => a.assetId)).size !== s.assets.length ||
    !isDeepStrictEqual(
      ordered(s.assets).map(({ assetId, kind }) => ({ assetId, kind })),
      ordered(s.requested).map(({ assetId, kind }) => ({ assetId, kind })),
    )
  )
    return finish("invalid_scenario");
  if (
    adapter.partner !== s.partner ||
    adapter.issuer !== s.issuer ||
    adapter.edition !== s.edition ||
    adapter.catalog !== s.catalog ||
    s.assets.some((a) => !adapter.codes[a.kind]?.includes(a.code))
  )
    return finish("unsupported");
  if (adapter.prerequisitesMet !== true) return finish("prerequisites");
  if (signal.aborted) return finish("cancelled");
  try {
    const batch = adapter.resolveBatch?.bind(adapter);
    if (!journal.bind(s.run, { scenario: s, mode: batch ? "batch" : "individual" }, recover))
      return finish("changed_run");
    let index = 0;
    async function execute<T extends z.ZodType>(op: Write, schema: T) {
      enter(op.step);
      if (signal.aborted) return { error: "cancelled" as const };
      const { id, fresh } = journal.reserve(s.run, index++);
      if (!fresh && !recover) return { error: "duplicate" as const };
      let raw: unknown;
      try {
        if (fresh) {
          writes++;
          raw = await waitForReply(signal, () => adapter.write(id, structuredClone(op), signal));
        } else {
          lookups++;
          raw = await waitForReply(signal, () => adapter.lookup(id, signal));
        }
      } catch {
        return { error: "outcome_unknown" as const };
      }
      if (signal.aborted || raw == null) return { error: "outcome_unknown" as const };
      const result = schema.safeParse(raw);
      if (!result.success) return { error: "invalid_response" as const };
      if (!journal.confirm(id, result.data)) return { error: "mismatch" as const };
      return { data: result.data, id };
    }
    const opened = await execute({ step: "application", scenario: s }, application);
    if (opened.error) return finish(opened.error);
    const app = opened.data.application;
    const bindings: z.infer<typeof bound>[] = [];
    if (batch) {
      for (const kind of new Set(s.assets.map((a) => a.kind))) {
        const assets = s.assets.filter((a) => a.kind === kind);
        const ack = await execute({ step: "batch", application: app, assets }, batchAck);
        if (ack.error) return finish(ack.error);
        enter("mapping");
        let raw: unknown;
        try {
          raw = await waitForReply(signal, () => batch(app, ack.id, signal));
        } catch {
          return finish(signal.aborted ? "cancelled" : "unresolved_mapping");
        }
        const map = mapping.safeParse(raw);
        if (!map.success) return finish("unresolved_mapping");
        const rows = ordered(map.data.bindings);
        const ids = [...bindings, ...rows].map((r) => r.item);
        if (
          map.data.application !== app ||
          new Set(ids).size !== ids.length ||
          !isDeepStrictEqual(
            ordered(assets),
            rows.map(({ assetId, code, kind }) => ({ assetId, code, kind })),
          ) ||
          !journal.bindMapping(ack.id, rows)
        )
          return finish("mismatch");
        bindings.push(...rows);
        items += rows.length;
      }
    } else
      for (const asset of s.assets) {
        const result = await execute({ step: "risk", application: app, asset }, attached);
        if (result.error) return finish(result.error);
        const { item, ...received } = result.data.binding;
        if (
          result.data.application !== app ||
          !isDeepStrictEqual(asset, received) ||
          bindings.some((b) => b.item === item)
        )
          return finish("mismatch");
        bindings.push(result.data.binding);
        items++;
      }
    const issued = await execute({ step: "quote", application: app, bindings }, canonicalQuote);
    if (issued.error) return finish(issued.error);
    const q = issued.data,
      p = q.policy;
    const expected = ordered(s.assets).map(({ assetId, kind }) => ({ assetId, kind }));
    const matches = (rows: { assetId: string; kind: string }[]) =>
      isDeepStrictEqual(
        expected,
        rows.map(({ assetId, kind }) => ({ assetId, kind })),
      );
    if (
      q.application !== app ||
      q.edition !== s.edition ||
      !isDeepStrictEqual(q.bindings, ordered(bindings)) ||
      p.issuer !== s.issuer ||
      p.start !== s.start ||
      p.riskRevision !== s.riskRevision ||
      !isDeepStrictEqual(p.assets, ordered(s.requested)) ||
      p.incidentRule !== s.incidentRule ||
      p.billing.kind !== s.frequency ||
      !matches(p.assets) ||
      !matches(p.price.items)
    )
      return finish("mismatch");
    const current = () => {
      const time = now();
      return Number.isSafeInteger(time) && p.issuedAt <= time && time < p.expiresAt;
    };
    if (!current()) return finish("not_current");
    const annual = firstYearCost(p);
    if (
      annual === null ||
      p.assets.some((a) => a.excesses.length !== a.perils.length) ||
      (items > 1 && !p.incidentRule)
    )
      return finish("unverified");
    enter("verify");
    let raw: unknown;
    try {
      raw = await waitForReply(signal, () => adapter.verify(p.reference, signal));
    } catch {
      return finish(signal.aborted ? "cancelled" : "unverified");
    }
    if (signal.aborted) return finish("cancelled");
    const check = confirmation.safeParse(raw);
    if (!check.success) return finish("unverified");
    const count =
      p.billing.kind === "schedule"
        ? p.billing.payments.length
        : p.billing.kind === "monthly"
          ? 12
          : 1;
    if (
      !isDeepStrictEqual(q, normalize(check.data.observation)) ||
      annual !== check.data.annualCents ||
      check.data.instalments !== count
    )
      return finish("mismatch");
    if (!current()) return finish("not_current");
    if (!journal.observe(p.issuer, p.reference, q.revision, p)) return finish("mismatch");
    enter("closed");
    return finish("passed");
  } catch {
    return finish("journal_error");
  }
}
