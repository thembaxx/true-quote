// Fault-injection consistency: every commitment pair (turn+event,
// lock+event, bind+event) is broken at its second insert with a database
// trigger, and the rollback must leave neither half behind — counts in the
// event log and the decision/turn tables stay paired, and the ops audit
// reports zero breaches on the recovered store while flagging deliberately
// half-written pairs planted afterwards.
import { describe, it } from "vitest";

import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA = await mkdtemp(join(tmpdir(), "truequote-fault-"));
process.env.DATA_DIR = DATA;

const { store } = await import("@/lib/db");
const { openRunJournal, readTurnsFrom, recordTurn } = await import("@/lib/runs");
const { appendDecision, confirmDecision, proposeDecision, readDecisionsFrom } =
  await import("@/lib/decisions");
const { readEvents, recordEvent } = await import("@/lib/event-store");
const { buildOpsReport } = await import("@/lib/ops-audit");

const STORE = join(DATA, "truequote.db");
const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
const ROW = {
  productId: "check-plan",
  provider: "Check Scheme",
  name: "Check Plan",
  monthlyZar: 1234.56,
  finePrintCatch: "First year excludes one condition.",
  category: "medical",
};
const QUOTE = {
  productId: ROW.productId,
  category: "medical",
  provider: ROW.provider,
  name: ROW.name,
  monthlyZar: ROW.monthlyZar,
};

await recordTurn({
  turnId: "turn_ok",
  chatId: "fault-chat",
  at: NOW - 60_000,
  ok: true,
  figures: 4,
  traced: 4,
  calls: 2,
  errorCount: 0,
  rows: [ROW],
});
// The seed turn carries its paired event, as a journal-recorded turn would.
await recordEvent({
  id: "turn:turn_ok",
  name: "turn_end",
  at: NOW - 60_000,
  turnId: "turn_ok",
  chatId: "fault-chat",
  turnOk: true,
  figures: 4,
  traced: 4,
  calls: 2,
  errorCount: 0,
});

function failEvent(trigger, name) {
  const db = new DatabaseSync(STORE);
  db.exec(
    `CREATE TRIGGER ${trigger} BEFORE INSERT ON events WHEN NEW.name = '${name}' BEGIN SELECT RAISE(ABORT, 'refused'); END`,
  );
  db.close();
}
function allowEvent(trigger) {
  const db = new DatabaseSync(STORE);
  db.exec(`DROP TRIGGER IF EXISTS ${trigger}`);
  db.close();
}

const counts = async () => {
  const events = await readEvents();
  const turns = readTurnsFrom(store());
  const decisions = readDecisionsFrom(store());
  return {
    turns: turns.length,
    turnEvents: events.filter((e) => e.name === "turn_end").length,
    pending: decisions.filter((d) => d.type === "pending").length,
    bound: decisions.filter((d) => d.type === "bound").length,
    lockEvents: events.filter((e) => e.name === "lock_quote").length,
    bindEvents: events.filter((e) => e.name === "bind_cover").length,
  };
};

const report = async () =>
  buildOpsReport({
    now: new Date(NOW),
    rates: [],
    turns: readTurnsFrom(store()),
    events: await readEvents(),
  });

const CASES = [
  [
    "a failed turn_end insert rolls back the turn, and the journal recovers after",
    async () => {
      const before = await counts();
      failEvent("fault_turn_end", "turn_end");
      const journal = await openRunJournal("fault-journal", {
        now: () => NOW,
        startRetention: false,
      });
      await journal.push({ type: "start", messageId: "turn-fault" });
      await journal.push({ type: "finish", finishReason: "stop" });
      await assert.rejects(() => journal.end());
      allowEvent("fault_turn_end");
      const after = await counts();
      assert.equal(after.turns, before.turns, "turn row survived its event failure");
      assert.equal(after.turnEvents, before.turnEvents);
      assert.ok(
        !readTurnsFrom(store()).some((t) => t.turnId === "turn-fault"),
        "rolled-back turn is readable",
      );
      // Recovery: the store takes the same turn cleanly once the fault clears.
      const retry = await openRunJournal("fault-journal", {
        now: () => NOW,
        startRetention: false,
      });
      await retry.push({ type: "start", messageId: "turn-fault" });
      await retry.push({ type: "finish", finishReason: "stop" });
      const turn = await retry.end();
      assert.equal(turn?.turnId, "turn-fault");
      const recovered = await counts();
      assert.equal(recovered.turns, before.turns + 1);
      assert.equal(recovered.turnEvents, before.turnEvents + 1);
    },
  ],
  [
    "a failed lock_quote insert rolls back the proposal",
    async () => {
      const before = await counts();
      failEvent("fault_lock", "lock_quote");
      await assert.rejects(() =>
        proposeDecision({ chatId: "fault-chat", turnId: "turn_ok", quote: QUOTE }),
      );
      allowEvent("fault_lock");
      const after = await counts();
      assert.deepEqual(after, before, "half-written lock pair survived");
      const proposed = await proposeDecision({
        chatId: "fault-chat",
        turnId: "turn_ok",
        quote: QUOTE,
      });
      assert.equal(proposed.status, "proposed");
      const recovered = await counts();
      assert.equal(recovered.pending, recovered.lockEvents);
    },
  ],
  [
    "a failed bind_cover insert rolls back the bind, then confirms cleanly",
    async () => {
      const proposed = await proposeDecision({
        chatId: "fault-chat",
        turnId: "turn_ok",
        quote: QUOTE,
      });
      assert.equal(proposed.status, "proposed");
      const before = await counts();
      failEvent("fault_bind", "bind_cover");
      await assert.rejects(() =>
        confirmDecision({ decisionId: proposed.decisionId, consent: true }),
      );
      allowEvent("fault_bind");
      const after = await counts();
      assert.deepEqual(after, before, "half-written bind pair survived");
      const bound = await confirmDecision({
        decisionId: proposed.decisionId,
        consent: true,
      });
      assert.equal(bound.status, "bound");
      const recovered = await counts();
      assert.equal(recovered.bound, recovered.bindEvents);
    },
  ],
  [
    "the recovered store reports zero ops-audit breaches",
    async () => {
      const r = await report();
      assert.equal(r.breaches, 0, JSON.stringify(r.findings));
    },
  ],
  [
    "ops audit flags deliberately half-written turn pairs",
    async () => {
      // A turn with no event, and an event with no turn.
      await recordTurn({
        turnId: "turn-orphan",
        chatId: "fault-chat",
        at: NOW,
        ok: true,
        figures: 1,
        traced: 1,
        calls: 1,
        errorCount: 0,
        rows: [ROW],
      });
      await recordEvent({
        id: "turn:ghost-turn",
        name: "turn_end",
        at: NOW,
        turnId: "ghost-turn",
        chatId: "fault-chat",
        turnOk: true,
        figures: 1,
        traced: 1,
        calls: 1,
        errorCount: 0,
      });
      // A decision row with no lock event beside it: invisible to counts
      // until paired-read, so assert the pending/lock divergence directly.
      await appendDecision({
        type: "pending",
        id: "orphan-decision",
        chatId: "fault-chat",
        at: NOW,
        turnId: "turn_ok",
        turnAt: NOW - 60_000,
        turnOk: true,
        evidence: "turn",
        quote: QUOTE,
      });
      const codes = (await report()).findings.map((f) => `${f.severity}:${f.code}`);
      assert.ok(codes.includes("breach:turn_without_event"), codes.join(","));
      assert.ok(codes.includes("breach:event_without_turn"), codes.join(","));
      const after = await counts();
      assert.ok(after.pending > after.lockEvents, "orphan pending must diverge from lock events");
    },
  ],
];

describe("fault-injection consistency", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
