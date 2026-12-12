// Pass 1: the lock/bind loop under generated interleavings.
//
// tests/unit/decisions.test.js pins each rule once, in order. This model
// explores the orderings those cases cannot: propose (valid and refused
// shapes), confirm, re-confirm under concurrency: 2, the 10-minute window
// expiring between propose and confirm, and retention pruning aged rows
// out from under a pending proposal. Invariants are the loop's own claims:
// at most one reference per decision, binds only inside the window, and
// lock/bind events paired 1:1 with the rows they count.
import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { store } from "@/lib/db";
import {
  DECISION_WINDOW_MS,
  confirmDecision,
  proposeDecision,
  readDecisionsFrom,
  type ConfirmResult,
  type DecisionDeps,
  type ProposeResult,
} from "@/lib/decisions";
import { readEvents } from "@/lib/event-store";
import { pruneJournalRetention, readTurnsFrom } from "@/lib/runs";
import { CHAT, FIXED_NOW, QUOTE, TrialStore, makeIdgen, seedTurns } from "./support";

type Variant = "valid" | "price" | "provider" | "unknownProduct" | "badTurn";

type Act =
  | { op: "propose"; variant: Variant }
  | { op: "confirm"; decisionId: string; pendingAt: number; confirmNow: number; consent: boolean }
  | { op: "advance"; ms: number }
  | { op: "pruneOld" };

type Reply =
  | ProposeResult
  | { outcome: ConfirmResult; atNow: number }
  | { now: number }
  | { pruned: boolean };

interface PendingSnap {
  id: string;
  turnId: string | null;
  at: number;
}
interface BoundSnap {
  id: string;
  reference: string;
  at: number;
}
interface Snap {
  now: number;
  turnsPresent: number;
  pending: PendingSnap[];
  bound: BoundSnap[];
  lockEvents: number;
  bindEvents: number;
}
interface State {
  boundRef: Record<string, string>;
  confirms: number;
}

class DecisionsApp {
  readonly store = new TrialStore();
  now = FIXED_NOW;
  readonly idgen = makeIdgen();
  readonly deps: DecisionDeps;

  constructor() {
    this.deps = { now: () => this.now, idgen: this.idgen };
  }

  async init(): Promise<void> {
    await this.store.open("truequote-tear-decisions-");
    this.now = FIXED_NOW;
    await seedTurns(this.now);
  }

  async close(): Promise<void> {
    await this.store.close();
  }

  async act(action: Act): Promise<Reply> {
    if (action.op === "advance") {
      this.now += action.ms;
      return { now: this.now };
    }
    if (action.op === "pruneOld") {
      this.now += 31 * 24 * 60 * 60 * 1000;
      await pruneJournalRetention(this.now, 30);
      return { pruned: true };
    }
    if (action.op === "confirm") {
      // Stamp the clock as this act executes: in a concurrent round an
      // advance may run first in the same tick, so a choices-time timestamp
      // would testify about a moment the confirm never saw.
      const atNow = this.now;
      const outcome = await confirmDecision(
        { decisionId: action.decisionId, consent: action.consent },
        this.deps,
      );
      return { outcome, atNow };
    }
    const quote =
      action.variant === "price"
        ? { ...QUOTE, monthlyZar: QUOTE.monthlyZar + 1 }
        : action.variant === "provider"
          ? { ...QUOTE, provider: "Imaginary Insurer" }
          : action.variant === "unknownProduct"
            ? { ...QUOTE, productId: "not-a-plan" }
            : QUOTE;
    const turnId = action.variant === "badTurn" ? "turn_bad" : "turn_ok";
    return proposeDecision({ chatId: CHAT, turnId, quote }, this.deps);
  }

  async observe(): Promise<Snap> {
    const db = store();
    const records = readDecisionsFrom(db);
    const events = await readEvents();
    return {
      now: this.now,
      turnsPresent: readTurnsFrom(db).length,
      pending: records.flatMap((r) =>
        r.type === "pending" ? [{ id: r.id, turnId: r.turnId, at: r.at }] : [],
      ),
      bound: records.flatMap((r) =>
        r.type === "bound" ? [{ id: r.id, reference: r.reference, at: r.at }] : [],
      ),
      lockEvents: events.filter((e) => e.name === "lock_quote").length,
      bindEvents: events.filter((e) => e.name === "bind_cover").length,
    };
  }
}

const decisions = host<DecisionsApp, Act, Reply, Snap>({
  open: async () => {
    const app = new DecisionsApp();
    await app.init();
    return app;
  },
  act: (app, action) => app.act(action),
  observe: (app) => app.observe(),
  close: (app) => app.close(),
});

export default test<Act, State, { decisions: typeof decisions }>({
  id: "decision-loop",
  maxSteps: 14,
  concurrency: 2,
  hosts: { decisions },
  state: () => ({ boundRef: {}, confirms: 0 }),
  choices(w): Choice<Act>[] {
    const snap = w.snapshots.decisions;
    const out: Choice<Act>[] = [];
    // Proposing against a pruned-away turn polls waitForTurn for 1.5s; the
    // unknown-turn rule is pinned in the unit cases, so only propose while
    // the seeded turns are still in the store.
    if (snap.turnsPresent > 0) {
      out.push(choice<Act>({ op: "propose", variant: "valid" }, 3));
      out.push(choice<Act>({ op: "propose", variant: "badTurn" }));
      out.push(choice<Act>({ op: "propose", variant: "price" }));
      out.push(choice<Act>({ op: "propose", variant: "provider" }));
      out.push(choice<Act>({ op: "propose", variant: "unknownProduct" }));
    }
    for (const pending of snap.pending) {
      out.push(
        choice<Act>(
          {
            op: "confirm",
            decisionId: pending.id,
            pendingAt: pending.at,
            confirmNow: snap.now,
            consent: true,
          },
          3,
        ),
      );
    }
    const latest = snap.pending[snap.pending.length - 1];
    if (latest) {
      // Offered twice so a concurrent round can double-tap the same confirm.
      out.push(
        choice<Act>({
          op: "confirm",
          decisionId: latest.id,
          pendingAt: latest.at,
          confirmNow: snap.now,
          consent: false,
        }),
      );
    }
    out.push(choice<Act>({ op: "advance", ms: 60_000 }));
    out.push(choice<Act>({ op: "advance", ms: DECISION_WINDOW_MS + 1_000 }));
    out.push(choice<Act>({ op: "pruneOld" }));
    return out;
  },
  act(w, action) {
    w.hosts.decisions.send(action);
  },
  reply(w, sent, reply) {
    const action = sent.action as Act;
    if (action.op === "propose") {
      const r = reply as ProposeResult;
      if (action.variant === "valid") {
        assert(r.status === "proposed", "valid-quote-proposed", JSON.stringify(r));
        if (r.status === "proposed") {
          expect(r.quote.monthlyZar, "canonical-price").toEqual(QUOTE.monthlyZar);
        }
      } else if (action.variant === "badTurn") {
        assert(
          r.status === "blocked" && r.code === "unverified_turn",
          "bad-turn-refused",
          JSON.stringify(r),
        );
      } else if (action.variant === "price") {
        assert(
          r.status === "blocked" && r.code === "price_mismatch",
          "price-drift-refused",
          JSON.stringify(r),
        );
      } else if (action.variant === "provider") {
        assert(
          r.status === "blocked" && r.code === "provider_mismatch",
          "provider-drift-refused",
          JSON.stringify(r),
        );
      } else {
        assert(
          r.status === "blocked" && r.code === "unknown_product",
          "unknown-product-refused",
          JSON.stringify(r),
        );
      }
      return;
    }
    if (action.op !== "confirm") return;
    w.state.confirms += 1;
    const { outcome: r, atNow } = reply as { outcome: ConfirmResult; atNow: number };
    if (r.status === "bound") {
      assert(/^CC-\d{4}-[A-Z0-9]{12}$/.test(r.reference), "reference-format", r.reference);
      const prior = w.state.boundRef[action.decisionId];
      if (prior) {
        assert(
          prior === r.reference,
          "double-confirm-same-reference",
          `${prior} != ${r.reference}`,
        );
      } else {
        assert(action.consent === true, "bind-needs-consent", action.decisionId);
        assert(
          atNow - action.pendingAt <= DECISION_WINDOW_MS,
          "bind-inside-window",
          `bound ${atNow - action.pendingAt}ms after propose`,
        );
        w.state.boundRef[action.decisionId] = r.reference;
      }
      return;
    }
    if (r.code === "expired_decision") {
      assert(atNow - action.pendingAt > DECISION_WINDOW_MS, "expiry-only-after-window", r.code);
    }
  },
  check(w) {
    const snap = w.snapshots.decisions;
    const references = snap.bound.map((b) => b.reference);
    expect(new Set(references).size, "one-reference-per-bound-row").toEqual(references.length);
    expect(snap.bindEvents, "bind-event-pairing").toEqual(snap.bound.length);
    expect(snap.lockEvents, "lock-event-pairing").toEqual(snap.pending.length);
    for (const pending of snap.pending) {
      expect(pending.turnId, "locks-only-from-verified-turn").toEqual("turn_ok");
    }
    for (const bound of snap.bound) {
      const pending = snap.pending.find((p) => p.id === bound.id);
      if (pending) {
        assert(
          bound.at - pending.at <= DECISION_WINDOW_MS,
          "bind-inside-window",
          `${bound.id} bound ${bound.at - pending.at}ms after propose`,
        );
      }
    }
  },
});
