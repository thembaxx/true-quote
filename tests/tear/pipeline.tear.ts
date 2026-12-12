// Pass 3: fake LLM stream -> journal -> grounding -> lock, end to end.
//
// The stand-in service here is the SSE chunk boundary the generate route
// tees into the journal (RunChunk sequences), answered by the test: clean
// spec, drifted hero price, tool output with no model spec, a cut stream,
// and a turn that priced nothing. Each sequence runs through the real
// openRunJournal/turnFrom (built-spec primacy included), and lock attempts
// then propose against the recorded turn exactly as the sheet does.
// The HTTP layer itself stays with tests/unit/generate-route.test.ts.
import { stat } from "node:fs/promises";

import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { store } from "@/lib/db";
import {
  proposeDecision,
  readDecisionsFrom,
  type DecisionDeps,
  type ProposeResult,
  type Quote,
} from "@/lib/decisions";
import { readEvents } from "@/lib/event-store";
import {
  doneFile,
  openRunJournal,
  readTurnsFrom,
  type RunChunk,
  type TurnRecord,
} from "@/lib/runs";
import {
  CHAT,
  FIXED_NOW,
  TrialStore,
  builtSpec,
  canonicalRow,
  makeIdgen,
  medicalToolOutput,
  specChunks,
  type CanonicalRow,
} from "./support";

type LlmKind = "clean" | "drift" | "builtOnly" | "cut" | "noTools";
type QuoteVariant = "canonical" | "drifted" | "wrongProvider";

type Act =
  | { op: "llmTurn"; kind: LlmKind }
  | { op: "lock"; turnId: string; variant: QuoteVariant; quote: Quote };

interface TurnSummary {
  turnId: string;
  kind: LlmKind;
  ok: boolean;
  aborted: boolean;
  figures: number;
  canonical: CanonicalRow;
}

type Reply = TurnSummary | ProposeResult;

interface TurnSnap {
  turnId: string;
  ok: boolean;
  aborted: boolean;
  figures: number;
  rows: { productId: string; monthlyZar: number }[];
}
interface PendingSnap {
  turnId: string | null;
  productId: string;
  monthlyZar: number;
}
interface Snap {
  turns: TurnSnap[];
  pending: PendingSnap[];
  lockEvents: number;
  doneExists: boolean;
}

interface State {
  turns: Record<
    string,
    { ok: boolean; aborted: boolean; priced: boolean; canonical: CanonicalRow }
  >;
}

class PipelineApp {
  readonly store = new TrialStore();
  readonly now = FIXED_NOW;
  readonly idgen = makeIdgen(1000);
  readonly deps: DecisionDeps;
  seq = 0;

  constructor() {
    this.deps = { now: () => this.now, idgen: this.idgen };
  }

  async init(): Promise<void> {
    await this.store.open("truequote-tear-pipeline-");
  }

  async close(): Promise<void> {
    await this.store.close();
  }

  async llmTurn(kind: LlmKind): Promise<TurnSummary> {
    const turnId = `turn-${++this.seq}`;
    const output = medicalToolOutput();
    const canonical = canonicalRow(output);
    const journal = await openRunJournal(CHAT, {
      now: () => this.now,
      startRetention: false,
    });
    const chunks: RunChunk[] = [{ type: "start", messageId: turnId }];
    if (kind !== "noTools") {
      chunks.push(
        { type: "tool-input-available", toolCallId: "call-1", toolName: "searchMedicalPlans" },
        { type: "tool-output-available", toolCallId: "call-1", output },
      );
      if (kind === "clean" || kind === "cut") chunks.push(...specChunks(builtSpec(output)));
      if (kind === "drift") chunks.push(...specChunks(builtSpec(output, true)));
      // builtOnly: no model spec at all; the builder is the spec of record.
    }
    if (kind === "cut") chunks.push({ type: "error", errorText: "stream cut by provider" });
    chunks.push({ type: "finish", finishReason: kind === "cut" ? "error" : "stop" });
    for (const chunk of chunks) await journal.push(chunk);
    const turn: TurnRecord | null = await journal.end();
    return {
      turnId,
      kind,
      ok: turn?.ok ?? false,
      aborted: turn?.aborted ?? false,
      figures: turn?.figures ?? 0,
      canonical,
    };
  }

  async act(action: Act): Promise<Reply> {
    if (action.op === "llmTurn") return this.llmTurn(action.kind);
    return proposeDecision({ chatId: CHAT, turnId: action.turnId, quote: action.quote }, this.deps);
  }

  async observe(): Promise<Snap> {
    const db = store();
    const records = readDecisionsFrom(db);
    const events = await readEvents();
    return {
      turns: readTurnsFrom(db).map((t) => ({
        turnId: t.turnId,
        ok: t.ok,
        aborted: t.aborted ?? false,
        figures: t.figures,
        rows: t.rows.map((r) => ({ productId: r.productId, monthlyZar: r.monthlyZar })),
      })),
      pending: records.flatMap((r) =>
        r.type === "pending"
          ? [
              {
                turnId: r.turnId,
                productId: r.quote.productId,
                monthlyZar: r.quote.monthlyZar,
              },
            ]
          : [],
      ),
      lockEvents: events.filter((e) => e.name === "lock_quote").length,
      doneExists: await stat(doneFile(CHAT))
        .then(() => true)
        .catch(() => false),
    };
  }
}

const pipeline = host<PipelineApp, Act, Reply, Snap>({
  open: async () => {
    const app = new PipelineApp();
    await app.init();
    return app;
  },
  act: (app, action) => app.act(action),
  observe: (app) => app.observe(),
  close: (app) => app.close(),
});

const quoteFor = (canonical: CanonicalRow, variant: QuoteVariant): Quote => ({
  productId: canonical.productId,
  category: "medical",
  provider: variant === "wrongProvider" ? "Imaginary Insurer" : canonical.provider,
  name: canonical.name,
  monthlyZar: canonical.monthlyZar + (variant === "drifted" ? 999 : 0),
});

export default test<Act, State, { pipeline: typeof pipeline }>({
  id: "turn-pipeline",
  maxSteps: 12,
  hosts: { pipeline },
  state: () => ({ turns: {} }),
  choices(w): Choice<Act>[] {
    const out: Choice<Act>[] = [
      choice<Act>({ op: "llmTurn", kind: "clean" }, 3),
      choice<Act>({ op: "llmTurn", kind: "drift" }, 2),
      choice<Act>({ op: "llmTurn", kind: "builtOnly" }, 2),
      choice<Act>({ op: "llmTurn", kind: "cut" }, 2),
      choice<Act>({ op: "llmTurn", kind: "noTools" }),
    ];
    for (const [turnId, turn] of Object.entries(w.state.turns)) {
      // A no-tools turn verifies vacuously (nothing priced, nothing traced)
      // and carries no rows, so there is nothing to lock against it.
      if (!turn.priced) continue;
      out.push(
        choice<Act>(
          {
            op: "lock",
            turnId,
            variant: "canonical",
            quote: quoteFor(turn.canonical, "canonical"),
          },
          2,
        ),
        choice<Act>({
          op: "lock",
          turnId,
          variant: "drifted",
          quote: quoteFor(turn.canonical, "drifted"),
        }),
        choice<Act>({
          op: "lock",
          turnId,
          variant: "wrongProvider",
          quote: quoteFor(turn.canonical, "wrongProvider"),
        }),
      );
    }
    return out;
  },
  act(w, action) {
    w.hosts.pipeline.send(action);
  },
  reply(w, sent, reply) {
    const action = sent.action as Act;
    if (action.op === "llmTurn") {
      const summary = reply as TurnSummary;
      w.state.turns[summary.turnId] = {
        ok: summary.ok,
        aborted: summary.aborted,
        priced: summary.kind !== "noTools",
        canonical: summary.canonical,
      };
      if (summary.kind === "cut") {
        assert(summary.aborted, "cut-stream-marked-aborted", summary.turnId);
        assert(!summary.ok, "cut-stream-never-verifies", summary.turnId);
      }
      if (summary.kind === "clean" || summary.kind === "drift" || summary.kind === "builtOnly") {
        // Drifted model specs are rescued by built-spec primacy by design;
        // the canonical row is what locks, never the model's figure.
        assert(summary.ok, "priced-turn-verifies", `${summary.kind} ${summary.turnId}`);
      }
      return;
    }
    const r = reply as ProposeResult;
    const turn = w.state.turns[action.turnId];
    if (r.status === "proposed") {
      assert(
        turn?.ok === true && !turn.aborted && turn.priced,
        "lock-only-from-verified-turn",
        action.turnId,
      );
      assert(action.variant === "canonical", "drifted-quote-never-locks", action.variant);
      expect(r.quote.monthlyZar, "lock-at-canonical-price").toEqual(action.quote.monthlyZar);
      return;
    }
    if (turn?.ok && !turn.aborted && turn.priced && action.variant === "canonical") {
      assert(false, "canonical-quote-locks", `${action.turnId}: ${r.code}`);
    }
    if (turn?.ok && turn.priced && action.variant === "drifted") {
      assert(r.code === "price_mismatch", "drifted-price-refused", r.code);
    }
    if (turn?.ok && turn.priced && action.variant === "wrongProvider") {
      assert(r.code === "provider_mismatch", "wrong-provider-refused", r.code);
    }
  },
  check(w) {
    const snap = w.snapshots.pipeline;
    expect(snap.lockEvents, "lock-event-pairing").toEqual(snap.pending.length);
    for (const turn of snap.turns) {
      if (turn.aborted) {
        assert(!turn.ok, "cut-stream-never-verifies", turn.turnId);
      }
    }
    for (const pending of snap.pending) {
      const turn = snap.turns.find((t) => t.turnId === pending.turnId);
      assert(turn?.ok === true, "locks-only-from-verified-turn", String(pending.turnId));
      const row = turn?.rows.find((r) => r.productId === pending.productId);
      expect(pending.monthlyZar, "lock-at-row-price").toEqual(row?.monthlyZar ?? -1);
    }
  },
});
