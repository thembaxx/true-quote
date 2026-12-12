// Pass 4: the paid-endpoint guards under generated sequences.
//
// Both guards are small state machines whose named cases pin single steps:
// the rate limiter (per-key fixed window, throttled pruning) and the model
// selector (a stage retires only on a model-gone error reported against the
// current stage; two in-flight streams failing together must not retire
// twice). This model interleaves allows, clock ticks and error kinds across
// trials and asserts the window limit, monotonic stage movement and the
// stale-stage guard as invariants over the whole sequence.
import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { FLOVIA_STAGE, createModelSelector } from "@/lib/model-fallback";
import { createRateLimiter } from "@/lib/rate-limit";
import { FIXED_NOW } from "./support";

const LIMIT = 3;
const WINDOW_MS = 60_000;
const STAGES = ["primary-model", "fallback-model", FLOVIA_STAGE];

type Act =
  | { op: "allow"; key: "a" | "b" }
  | { op: "tick"; ms: number }
  | { op: "noteError"; kind: "quota" | "goneCurrent" | "goneStale" };

type Reply =
  | { allowed: boolean; remaining: number; retryAfterMs: number; atNow: number }
  | { now: number }
  | { retired: boolean; stageBefore: string; stageAfter: string };

interface Snap {
  now: number;
  stage: string;
  allowed: { key: string; at: number }[];
}

interface State {
  stageFloor: number;
}

function goneError(stage: string): Error {
  return Object.assign(new Error(`model models/${stage} not found`), { statusCode: 404 });
}

class GuardsApp {
  now = FIXED_NOW;
  readonly limiter = createRateLimiter({
    limit: LIMIT,
    windowMs: WINDOW_MS,
    now: () => this.now,
  });
  readonly selector = createModelSelector("primary-model", "fallback-model", { flovia: true });
  readonly allowed: { key: string; at: number }[] = [];

  act(action: Act): Reply {
    if (action.op === "tick") {
      this.now += action.ms;
      return { now: this.now };
    }
    if (action.op === "allow") {
      const atNow = this.now;
      const decision = this.limiter.allow(action.key);
      if (decision.allowed) this.allowed.push({ key: action.key, at: atNow });
      return { ...decision, atNow };
    }
    const stageBefore = this.selector.current();
    let retired: boolean;
    if (action.kind === "quota") {
      retired = this.selector.noteError(
        Object.assign(new Error("quota exceeded"), { statusCode: 429 }),
      );
    } else if (action.kind === "goneCurrent") {
      retired = this.selector.noteError(goneError(stageBefore), stageBefore);
    } else {
      retired = this.selector.noteError(goneError("primary-model"), "primary-model");
    }
    return { retired, stageBefore, stageAfter: this.selector.current() };
  }

  observe(): Snap {
    return {
      now: this.now,
      stage: this.selector.current(),
      allowed: this.allowed.map((a) => ({ ...a })),
    };
  }
}

const guards = host<GuardsApp, Act, Reply, Snap>({
  open: () => new GuardsApp(),
  act: (app, action) => app.act(action),
  observe: (app) => app.observe(),
});

export default test<Act, State, { guards: typeof guards }>({
  id: "endpoint-guards",
  maxSteps: 16,
  concurrency: 2,
  hosts: { guards },
  state: () => ({ stageFloor: 0 }),
  choices(w): Choice<Act>[] {
    const out: Choice<Act>[] = [
      choice<Act>({ op: "allow", key: "a" }, 3),
      choice<Act>({ op: "allow", key: "b" }, 2),
      choice<Act>({ op: "tick", ms: 10_000 }),
      choice<Act>({ op: "tick", ms: WINDOW_MS + 1_000 }),
      choice<Act>({ op: "noteError", kind: "quota" }),
      choice<Act>({ op: "noteError", kind: "goneCurrent" }, 2),
    ];
    if (w.snapshots.guards.stage !== "primary-model") {
      out.push(choice<Act>({ op: "noteError", kind: "goneStale" }, 2));
    }
    return out;
  },
  act(w, action) {
    w.state.stageFloor = Math.max(w.state.stageFloor, STAGES.indexOf(w.snapshots.guards.stage));
    w.hosts.guards.send(action);
  },
  reply(w, sent, reply) {
    const action = sent.action as Act;
    if (action.op === "allow") {
      const r = reply as Extract<Reply, { allowed: boolean }>;
      if (r.allowed) {
        assert(r.remaining >= 0 && r.retryAfterMs === 0, "allowed-within-limit", JSON.stringify(r));
      } else {
        assert(
          r.retryAfterMs > 0 && r.retryAfterMs <= WINDOW_MS,
          "denied-with-retry-after",
          JSON.stringify(r),
        );
      }
      return;
    }
    if (action.op !== "noteError") return;
    const r = reply as Extract<Reply, { retired: boolean }>;
    if (action.kind === "quota") {
      assert(!r.retired, "quota-never-retires", r.stageAfter);
    } else if (action.kind === "goneStale") {
      assert(!r.retired, "stale-stage-retires-nothing", r.stageAfter);
    } else if (r.stageBefore === FLOVIA_STAGE) {
      assert(!r.retired, "terminal-stage-stable", r.stageAfter);
    } else {
      assert(r.retired, "gone-model-retires-current-stage", JSON.stringify(r));
      expect(STAGES.indexOf(r.stageAfter), "retirement-advances-one-stage").toEqual(
        STAGES.indexOf(r.stageBefore) + 1,
      );
    }
  },
  check(w) {
    const snap = w.snapshots.guards;
    assert(STAGES.indexOf(snap.stage) >= w.state.stageFloor, "stage-never-goes-back", snap.stage);
    for (const key of ["a", "b"]) {
      const times = snap.allowed.filter((a) => a.key === key).map((a) => a.at);
      let i = 0;
      while (i < times.length) {
        const anchor = times[i] as number;
        let count = 0;
        let j = i;
        while (j < times.length && (times[j] as number) < anchor + WINDOW_MS) {
          j += 1;
          count += 1;
        }
        assert(count <= LIMIT, "window-limit-holds", `${key}: ${count} in window at ${anchor}`);
        i = j;
      }
    }
  },
});
