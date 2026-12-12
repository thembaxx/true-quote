// Pass 2: the run journal lifecycle under generated interleavings.
//
// The named cases cover erasure and retention one at a time. This model
// sequences them against a live journal: open, push chunks (including a
// sensitive income figure that must never reach disk), end, abort, erase a
// chat whose journal is still open, and prune past retention. The claims
// under test are the journal's own: an erased chat does not resurrect when
// its stream finishes, a turn and its turn_end event commit together, the
// .done marker appears only after a clean end, and redaction holds on disk.
import { readFile, stat } from "node:fs/promises";

import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { store } from "@/lib/db";
import { eraseChat } from "@/lib/erasure";
import { readEvents } from "@/lib/event-store";
import {
  doneFile,
  openRunJournal,
  pruneJournalRetention,
  readTurnsFrom,
  streamFile,
  type RunChunk,
  type RunJournal,
} from "@/lib/runs";
import { CHAT, FIXED_NOW, TrialStore } from "./support";

const SECRET = "987654321";

type PushKind = "start" | "toolInput" | "toolOutput" | "spec" | "error";

type Act =
  | { op: "open" }
  | { op: "push"; kind: PushKind }
  | { op: "end" }
  | { op: "abort" }
  | { op: "erase" }
  | { op: "pruneOld" };

interface Snap {
  active: boolean;
  generation: number;
  started: boolean;
  now: number;
  turns: string[];
  turnEvents: string[];
  streamExists: boolean;
  doneExists: boolean;
  streamText: string | null;
}

interface State {
  forbidTurns: boolean;
  expectedDone: boolean;
  doneUnknown: boolean;
  erasedGeneration: number;
  endingGeneration: number;
}

type Reply =
  | { generation: number }
  | { pushed: PushKind }
  | { turnId: string | null; generation: number }
  | { aborted: true }
  | { turns: number; decisions: number; events: number; files: number }
  | { pruned: true };

class JournalApp {
  readonly store = new TrialStore();
  now = FIXED_NOW;
  journal: RunJournal | null = null;
  generation = 0;
  started = false;

  async init(): Promise<void> {
    await this.store.open("truequote-tear-journal-");
    this.now = FIXED_NOW;
  }

  async close(): Promise<void> {
    if (this.journal) await this.journal.abort().catch(() => {});
    this.journal = null;
    await this.store.close();
  }

  chunk(kind: PushKind): RunChunk {
    switch (kind) {
      case "start":
        return { type: "start", messageId: `turn-g${this.generation}` };
      case "toolInput":
        return { type: "tool-input-available", toolCallId: "c1", toolName: "searchMedicalPlans" };
      case "toolOutput":
        return {
          type: "tool-output-available",
          toolCallId: "c1",
          output: { inputs: { children: 1, monthlyIncomeZar: 987654321 }, options: [] },
        };
      case "spec":
        return {
          type: "data-spec",
          data: { type: "patch", patch: { op: "replace", path: "/root", value: "root1" } },
        };
      case "error":
        return { type: "error", errorText: "stream cut" };
    }
  }

  async act(action: Act): Promise<Reply> {
    if (action.op === "open") {
      this.journal = await openRunJournal(CHAT, {
        now: () => this.now,
        startRetention: false,
      });
      this.generation += 1;
      this.started = false;
      return { generation: this.generation };
    }
    if (action.op === "push") {
      if (!this.journal) return { pushed: action.kind };
      await this.journal.push(this.chunk(action.kind));
      if (action.kind === "start") this.started = true;
      return { pushed: action.kind };
    }
    if (action.op === "end") {
      const generation = this.generation;
      const turn = this.journal ? await this.journal.end() : null;
      this.journal = null;
      this.started = false;
      return { turnId: turn?.turnId ?? null, generation };
    }
    if (action.op === "abort") {
      if (this.journal) await this.journal.abort();
      this.journal = null;
      this.started = false;
      return { aborted: true };
    }
    if (action.op === "erase") {
      return eraseChat(CHAT);
    }
    this.now += 31 * 24 * 60 * 60 * 1000;
    await pruneJournalRetention(this.now, 30);
    return { pruned: true };
  }

  async observe(): Promise<Snap> {
    const db = store();
    const exists = async (path: string) =>
      stat(path)
        .then(() => true)
        .catch(() => false);
    const [streamExists, doneExists, streamText, events] = await Promise.all([
      exists(streamFile(CHAT)),
      exists(doneFile(CHAT)),
      readFile(streamFile(CHAT), "utf8").catch(() => null),
      readEvents(),
    ]);
    return {
      active: this.journal !== null,
      generation: this.generation,
      started: this.started,
      now: this.now,
      turns: readTurnsFrom(db).map((t) => t.turnId),
      turnEvents: events.filter((e) => e.name === "turn_end").map((e) => e.id),
      streamExists,
      doneExists,
      streamText,
    };
  }
}

const journalHost = host<JournalApp, Act, Reply, Snap>({
  open: async () => {
    const app = new JournalApp();
    await app.init();
    return app;
  },
  act: (app, action) => app.act(action),
  observe: (app) => app.observe(),
  close: (app) => app.close(),
});

export default test<Act, State, { journal: typeof journalHost }>({
  id: "journal-lifecycle",
  maxSteps: 14,
  hosts: { journal: journalHost },
  state: () => ({
    forbidTurns: false,
    expectedDone: false,
    doneUnknown: false,
    erasedGeneration: 0,
    endingGeneration: 0,
  }),
  choices(w): Choice<Act>[] {
    const snap = w.snapshots.journal;
    const out: Choice<Act>[] = [];
    if (!snap.active) {
      out.push(choice<Act>({ op: "open" }, 3));
    } else {
      if (!snap.started) out.push(choice<Act>({ op: "push", kind: "start" }, 2));
      if (snap.started) {
        out.push(choice<Act>({ op: "push", kind: "toolInput" }));
        out.push(choice<Act>({ op: "push", kind: "toolOutput" }, 2));
        out.push(choice<Act>({ op: "push", kind: "spec" }));
      }
      out.push(choice<Act>({ op: "push", kind: "error" }));
      out.push(choice<Act>({ op: "end" }, 3));
      out.push(choice<Act>({ op: "abort" }));
    }
    out.push(choice<Act>({ op: "erase" }));
    out.push(choice<Act>({ op: "pruneOld" }));
    return out;
  },
  act(w, action) {
    if (action.op === "erase") {
      w.state.erasedGeneration = w.snapshots.journal.generation;
      w.state.forbidTurns = true;
    }
    if (action.op === "end") {
      w.state.endingGeneration = w.snapshots.journal.generation;
    }
    w.hosts.journal.send(action);
  },
  reply(w, sent, reply) {
    const action = sent.action as Act;
    if (action.op === "open") {
      w.state.forbidTurns = false;
      w.state.expectedDone = false;
      w.state.doneUnknown = false;
      return;
    }
    if (action.op === "erase") {
      w.state.forbidTurns = true;
      w.state.expectedDone = false;
      w.state.doneUnknown = false;
      return;
    }
    if (action.op === "abort") {
      w.state.expectedDone = false;
      w.state.doneUnknown = false;
      return;
    }
    if (action.op === "pruneOld") {
      // Retention deletes rows by virtual time but files by real mtime, so
      // the .done expectation is unverifiable until the next lifecycle event.
      w.state.doneUnknown = true;
      return;
    }
    if (action.op === "end") {
      const r = reply as { turnId: string | null; generation: number };
      const erasedThisGeneration = w.state.forbidTurns && w.state.erasedGeneration === r.generation;
      if (erasedThisGeneration) {
        assert(r.turnId === null, "erased-turn-stays-gone", String(r.turnId));
      }
      w.state.expectedDone = !erasedThisGeneration;
      w.state.doneUnknown = false;
    }
  },
  check(w) {
    const snap = w.snapshots.journal;
    if (w.state.forbidTurns) {
      expect(snap.turns.length, "erased-turn-stays-gone").toEqual(0);
      expect(snap.doneExists, "erased-done-stays-gone").toEqual(false);
    }
    if (!w.state.doneUnknown) {
      expect(snap.doneExists, "done-only-after-clean-end").toEqual(w.state.expectedDone);
    }
    const expectedEvents = snap.turns.map((t) => `turn:${t}`).sort();
    expect([...snap.turnEvents].sort(), "turn-event-pairing").toEqual(expectedEvents);
    if (snap.streamText !== null) {
      assert(!snap.streamText.includes(SECRET), "journal-redacts-sensitive-values", SECRET);
    }
  },
});
