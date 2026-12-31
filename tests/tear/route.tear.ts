// Pass 5: the HTTP handlers as a system — generate -> journal -> resume ->
// decision, with the language model answered by the test at the AI SDK
// boundary (the seam createGenerateHandler already exposes).
//
// The pipeline model drives RunChunks into the journal directly; this model
// drives real Request objects through the route handlers, so the intake
// gate, model-fallback wiring, journal teeing, resume endpoint and the
// decision endpoint's own rate limits are all in the loop. Scripts: priced,
// drifted hero price, cut provider stream (the tee branch throws, the
// journal aborts, and no turn is recorded), intake gate, and no model key.
// Route modules are imported dynamically in host init, after the limiter
// env caps are raised: their limiters are process singletons and a 200-run
// exploration must not spend its per-minute budget on itself.
process.env.RATE_LIMIT_PER_MINUTE = "600";
process.env.GLOBAL_RATE_LIMIT_PER_MINUTE = "6000";
process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
delete process.env.FLOVIA_API_KEY;

import { stat } from "node:fs/promises";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { MockLanguageModelV4, convertArrayToReadableStream } from "ai/test";

import { assert, choice, expect, host, test, type Choice } from "@anomaly/tear/mbt";

import { store } from "@/lib/db";
import { readDecisionsFrom, type Quote } from "@/lib/decisions";
import { eraseChat } from "@/lib/erasure";
import { readEvents } from "@/lib/event-store";
import { searchMedical } from "@/lib/engine/medical";
import { readTurnsFrom, streamFile } from "@/lib/runs";
import { TrialStore } from "./support";

type Script = "priced" | "drift" | "cut" | "intake" | "noKey";
type QuoteVariant = "canonical" | "drifted";

type Act =
  | { op: "generate"; kind: Script }
  | { op: "resume"; chatId: string }
  | { op: "propose"; chatId: string; turnId: string; variant: QuoteVariant; quote: Quote }
  | { op: "confirm"; decisionId: string }
  | { op: "erase"; chatId: string };

interface Canonical {
  productId: string;
  provider: string;
  name: string;
  monthlyZar: number;
}

interface GenSummary {
  kind: Script;
  status: number;
  chatId: string;
  turnId: string | null;
  ok: boolean;
  aborted: boolean;
  figures: number;
  streamError: boolean;
  canonical: Canonical | null;
}

interface RouteReply {
  status: number;
  code?: string;
  decisionId?: string;
  reference?: string;
}

type Reply =
  | GenSummary
  | RouteReply
  | { status: number; bodyLength: number }
  | { erased: string; files: number };

interface TurnSnap {
  turnId: string;
  chatId: string;
  ok: boolean;
  aborted: boolean;
}
interface Snap {
  turns: TurnSnap[];
  pending: { id: string; turnId: string | null }[];
  lockEvents: number;
  journals: { chatId: string; streamExists: boolean }[];
}

interface TurnState {
  turnId: string | null;
  ok: boolean;
  aborted: boolean;
  priced: boolean;
  canonical: Canonical | null;
}
interface State {
  turns: Record<string, TurnState>;
  erasedChats: string[];
  boundRef: Record<string, string>;
}

let processIpSeq = 0;

const USAGE = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 10, text: 10, reasoning: 0 },
  totalTokens: 20,
};
const PRICED_TEXT =
  "Details from the intake card:\n- children: 2\n- childAges: 7, 9\n- adults: 2\n- province: Gauteng\nUse these values when calling the tools.";
const INTAKE_TEXT = "Compare medical aid for 2 adults and 2 children in Gauteng.";
const TOOL_INPUT = JSON.stringify({ children: 2, childAges: [7, 9], adults: 2 });

function specText(drift: boolean): string {
  const option = searchMedical({ children: 2, childAges: [7, 9], adults: 2 }).options[0];
  if (!option) throw new Error("engine priced nothing");
  return [
    JSON.stringify({ op: "add", path: "/root", value: "main" }),
    JSON.stringify({
      op: "add",
      path: "/elements/main",
      value: {
        type: "MedicalAidCard",
        props: {
          productId: option.planId,
          category: "medical",
          provider: option.scheme,
          name: option.plan,
          monthlyZar: option.monthlyPremiumZar + (drift ? 999 : 0),
          finePrintCatch: option.finePrintCatch,
          rank: 1,
        },
      },
    }),
  ].join("\n");
}

const INTAKE_SPEC = [
  JSON.stringify({ op: "add", path: "/root", value: "main" }),
  JSON.stringify({
    op: "add",
    path: "/elements/main",
    value: {
      type: "IntakeCard",
      props: { title: "Medical aid", fields: ["childAges"], submitLabel: "Compare plans" },
    },
  }),
].join("\n");

type Handler = (req: Request) => Promise<Response>;

class RouteApp {
  readonly store = new TrialStore();
  handler: Handler | null = null;
  resumeGET: Handler | null = null;
  decisionPOST: Handler | null = null;
  script: Script = "priced";
  calls = 0;
  chatSeq = 0;
  readonly pending: Promise<void>[] = [];
  readonly chats: string[] = [];
  /** One browser cookie jar, claimed by the first live generate response. */
  ownerCookie = "";
  genChain: Promise<unknown> = Promise.resolve();
  readonly model = new MockLanguageModelV4({
    doGenerate: async () => this.decideGenerate(),
    doStream: async () => this.decideStream(),
  });

  async init(): Promise<void> {
    await this.store.open("truequote-tear-route-");
    const generateRoute = await import("@/app/api/generate-ui/route");
    const resumeRoute = await import("@/app/api/generate-ui/resume/route");
    const decisionRoute = await import("@/app/api/decision/route");
    this.handler = generateRoute.createGenerateHandler(
      () => this.model,
      (task) => {
        this.pending.push(task());
      },
    );
    this.resumeGET = resumeRoute.GET;
    this.decisionPOST = decisionRoute.POST;
  }

  async close(): Promise<void> {
    await this.store.close();
  }

  nextIp(): string {
    // Process-wide, not per-trial: the route limiters are process singletons
    // on a real-time clock, and resetting IPs per trial concentrates the
    // first actions of thousands of trials onto a few addresses, tripping
    // the resume limiter's per-connection cap inside one minute window.
    processIpSeq += 1;
    return `192.0.2.${(processIpSeq % 250) + 1}`;
  }

  rememberOwnerCookie(response: Response): void {
    const match = response.headers.get("set-cookie")?.match(/(?:^|,\s*)qd_owner=([^;]+)/);
    if (match && !this.ownerCookie) this.ownerCookie = `qd_owner=${match[1]}`;
  }

  ownerHeaders(): Record<string, string> {
    return this.ownerCookie ? { cookie: this.ownerCookie } : {};
  }

  decideGenerate() {
    this.calls += 1;
    if (this.script === "intake") {
      return {
        content: [{ type: "text" as const, text: INTAKE_SPEC }],
        finishReason: { unified: "stop" as const, raw: "stop" },
        usage: USAGE,
        warnings: [],
      };
    }
    if (this.calls === 1) {
      return {
        content: [
          {
            type: "tool-call" as const,
            toolCallId: "call-1",
            toolName: "searchMedicalPlans",
            input: TOOL_INPUT,
          },
        ],
        finishReason: { unified: "tool-calls" as const, raw: "tool-calls" },
        usage: USAGE,
        warnings: [],
      };
    }
    return {
      content: [{ type: "text" as const, text: specText(this.script === "drift") }],
      finishReason: { unified: "stop" as const, raw: "stop" },
      usage: USAGE,
      warnings: [],
    };
  }

  decideStream() {
    this.calls += 1;
    const textParts = (text: string): LanguageModelV4StreamPart[] => [
      { type: "text-start", id: "t1" },
      { type: "text-delta", id: "t1", delta: text },
      { type: "text-end", id: "t1" },
      { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage: USAGE },
    ];
    if (this.script === "intake") {
      return { stream: convertArrayToReadableStream(textParts(INTAKE_SPEC)) };
    }
    if (this.calls === 1) {
      return {
        stream: convertArrayToReadableStream([
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "searchMedicalPlans",
            input: TOOL_INPUT,
          },
          {
            type: "finish",
            finishReason: { unified: "tool-calls", raw: "tool-calls" },
            usage: USAGE,
          },
        ] as LanguageModelV4StreamPart[]),
      };
    }
    if (this.script === "cut") {
      return {
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue({ type: "text-start", id: "t1" });
            controller.enqueue({ type: "text-delta", id: "t1", delta: "partial" });
            controller.error(new Error("provider stream cut"));
          },
        }),
      };
    }
    return { stream: convertArrayToReadableStream(textParts(specText(this.script === "drift"))) };
  }

  generate(kind: Script): Promise<GenSummary> {
    // Serialise generates: the mock's script/calls are per-turn state, and a
    // concurrent round must not switch the script under an in-flight turn.
    const run = this.genChain.then(() => this.generateNow(kind));
    this.genChain = run.catch(() => {});
    return run;
  }

  async generateNow(kind: Script): Promise<GenSummary> {
    const chatId = `tear-route-${++this.chatSeq}`;
    this.chats.push(chatId);
    this.script = kind;
    this.calls = 0;
    const savedKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (kind === "noKey") delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    let status = 0;
    let streamError = false;
    try {
      const res = await (this.handler as Handler)(
        new Request("http://localhost/api/generate-ui", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": this.nextIp(),
            ...this.ownerHeaders(),
          },
          body: JSON.stringify({
            id: chatId,
            messages: [
              {
                role: "user",
                parts: [{ type: "text", text: kind === "intake" ? INTAKE_TEXT : PRICED_TEXT }],
              },
            ],
          }),
        }),
      );
      this.rememberOwnerCookie(res);
      status = res.status;
      try {
        await res.text();
      } catch {
        streamError = true;
      }
      await Promise.allSettled(this.pending);
      this.pending.length = 0;
    } finally {
      if (savedKey !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = savedKey;
    }
    const turn = readTurnsFrom(store()).find((t) => t.chatId === chatId);
    const cheapest = turn?.rows.reduce<Canonical | null>((best, row) => {
      const candidate: Canonical = {
        productId: row.productId,
        provider: row.provider,
        name: row.name,
        monthlyZar: row.monthlyZar,
      };
      return best === null || candidate.monthlyZar < best.monthlyZar ? candidate : best;
    }, null);
    return {
      kind,
      status,
      chatId,
      turnId: turn?.turnId ?? null,
      ok: turn?.ok ?? false,
      aborted: turn?.aborted ?? false,
      figures: turn?.figures ?? 0,
      streamError,
      canonical: cheapest ?? null,
    };
  }

  async resume(chatId: string): Promise<{ status: number; bodyLength: number }> {
    // Abort shortly after connecting, as a tab going away would: if erasure
    // deleted the .done marker between resume's open() and its done-check,
    // the tail loop polls an unlinked handle until its own deadline instead.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 300);
    try {
      const res = await (this.resumeGET as Handler)(
        new Request(`http://localhost/api/generate-ui/resume?id=${chatId}`, {
          headers: { "x-forwarded-for": this.nextIp(), ...this.ownerHeaders() },
          signal: controller.signal,
        }),
      );
      const body = await res.text();
      return { status: res.status, bodyLength: body.length };
    } finally {
      clearTimeout(timer);
    }
  }

  async propose(chatId: string, turnId: string, quote: Quote): Promise<RouteReply> {
    const res = await (this.decisionPOST as Handler)(
      new Request("http://localhost/api/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": this.nextIp(),
          ...this.ownerHeaders(),
        },
        body: JSON.stringify({ action: "propose", chatId, turnId, quote }),
      }),
    );
    const body = (await res.json().catch(() => ({}))) as RouteReply & { decisionId?: string };
    return { status: res.status, code: body.code, decisionId: body.decisionId };
  }

  async confirm(decisionId: string): Promise<RouteReply> {
    const res = await (this.decisionPOST as Handler)(
      new Request("http://localhost/api/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": this.nextIp(),
          ...this.ownerHeaders(),
        },
        body: JSON.stringify({ action: "confirm", decisionId, consent: true }),
      }),
    );
    const body = (await res.json().catch(() => ({}))) as RouteReply & { reference?: string };
    return { status: res.status, code: body.code, reference: body.reference };
  }

  async erase(chatId: string): Promise<{ erased: string; files: number }> {
    const result = await eraseChat(chatId);
    return { erased: chatId, files: result.files };
  }

  async act(action: Act): Promise<Reply> {
    switch (action.op) {
      case "generate":
        return this.generate(action.kind);
      case "resume":
        return this.resume(action.chatId);
      case "propose":
        return this.propose(action.chatId, action.turnId, action.quote);
      case "confirm":
        return this.confirm(action.decisionId);
      case "erase":
        return this.erase(action.chatId);
    }
  }

  async observe(): Promise<Snap> {
    const db = store();
    const records = readDecisionsFrom(db);
    const events = await readEvents();
    return {
      turns: readTurnsFrom(db).map((t) => ({
        turnId: t.turnId,
        chatId: t.chatId,
        ok: t.ok,
        aborted: t.aborted ?? false,
      })),
      pending: records.flatMap((r) =>
        r.type === "pending" ? [{ id: r.id, turnId: r.turnId }] : [],
      ),
      lockEvents: events.filter((e) => e.name === "lock_quote").length,
      journals: await Promise.all(
        this.chats.map(async (chatId) => ({
          chatId,
          streamExists: await stat(streamFile(chatId))
            .then(() => true)
            .catch(() => false),
        })),
      ),
    };
  }
}

const routeHost = host<RouteApp, Act, Reply, Snap>({
  open: async () => {
    const app = new RouteApp();
    await app.init();
    return app;
  },
  act: (app, action) => app.act(action),
  observe: (app) => app.observe(),
  close: (app) => app.close(),
});

const quoteFor = (canonical: Canonical, variant: QuoteVariant): Quote => ({
  productId: canonical.productId,
  category: "medical",
  provider: canonical.provider,
  name: canonical.name,
  monthlyZar: canonical.monthlyZar + (variant === "drifted" ? 999 : 0),
});

export default test<Act, State, { route: typeof routeHost }>({
  id: "route-system",
  maxSteps: 12,
  concurrency: 2,
  hosts: { route: routeHost },
  state: () => ({ turns: {}, erasedChats: [], boundRef: {} }),
  choices(w): Choice<Act>[] {
    const out: Choice<Act>[] = [
      choice<Act>({ op: "generate", kind: "priced" }, 3),
      choice<Act>({ op: "generate", kind: "drift" }, 2),
      choice<Act>({ op: "generate", kind: "cut" }, 2),
      choice<Act>({ op: "generate", kind: "intake" }),
      choice<Act>({ op: "generate", kind: "noKey" }),
    ];
    for (const [chatId, turn] of Object.entries(w.state.turns)) {
      if (!w.state.erasedChats.includes(chatId)) {
        out.push(choice<Act>({ op: "resume", chatId }));
      }
      if (turn.turnId && turn.priced && !w.state.erasedChats.includes(chatId)) {
        const canonical = turn.canonical as Canonical;
        out.push(
          choice<Act>(
            {
              op: "propose",
              chatId,
              turnId: turn.turnId,
              variant: "canonical",
              quote: quoteFor(canonical, "canonical"),
            },
            2,
          ),
          choice<Act>({
            op: "propose",
            chatId,
            turnId: turn.turnId,
            variant: "drifted",
            quote: quoteFor(canonical, "drifted"),
          }),
        );
      }
      if (!w.state.erasedChats.includes(chatId)) {
        out.push(choice<Act>({ op: "erase", chatId }));
      }
    }
    const latest = w.snapshots.route.pending[w.snapshots.route.pending.length - 1];
    if (latest) {
      out.push(choice<Act>({ op: "confirm", decisionId: latest.id }, 2));
    }
    return out;
  },
  act(w, action) {
    w.hosts.route.send(action);
  },
  reply(w, sent, reply) {
    const action = sent.action as Act;
    if (action.op === "generate") {
      const summary = reply as GenSummary;
      w.state.turns[summary.chatId] = {
        turnId: summary.turnId,
        ok: summary.ok,
        aborted: summary.aborted,
        priced: summary.figures > 0,
        canonical: summary.canonical,
      };
      if (summary.kind === "priced" || summary.kind === "drift") {
        assert(summary.status === 200, "priced-route-answers", String(summary.status));
        assert(summary.turnId !== null && summary.ok, "priced-route-turn-verifies", summary.chatId);
        assert(!summary.aborted, "clean-stream-not-aborted", summary.chatId);
      } else if (summary.kind === "cut") {
        assert(summary.streamError, "cut-stream-surfaces-error", summary.chatId);
        // Journal ratchet (plan 037): a cut stream records a failed, aborted
        // turn instead of vanishing, so revert rates count it and it can
        // become a grounding fixture. It never verifies and never locks
        // (check() asserts cut-stream-never-verifies below).
        assert(
          summary.turnId !== null && summary.aborted && !summary.ok,
          "cut-stream-records-aborted-turn",
          summary.chatId,
        );
      } else if (summary.kind === "intake") {
        assert(
          summary.status === 200 && summary.figures === 0,
          "intake-turn-unpriced",
          summary.chatId,
        );
      } else {
        assert(summary.status === 503, "no-key-refuses-before-spend", String(summary.status));
        assert(summary.turnId === null, "no-key-records-no-turn", summary.chatId);
      }
      return;
    }
    if (action.op === "resume") {
      const r = reply as { status: number; bodyLength: number };
      // 204-empty for a finished or erased chat; a resume that opened the
      // journal before a same-round erasure replays frames, then the client
      // abort ends the tail. Either way it must terminate.
      assert(
        (r.status === 204 && r.bodyLength === 0) || (r.status === 200 && r.bodyLength > 0),
        "resume-terminates",
        JSON.stringify(r),
      );
      return;
    }
    if (action.op === "erase") {
      w.state.erasedChats.push(action.chatId);
      return;
    }
    if (action.op === "propose") {
      const r = reply as RouteReply;
      const turn = w.state.turns[action.chatId];
      if (w.state.erasedChats.includes(action.chatId)) {
        // Erasure may have executed earlier in this concurrent round; the
        // recorded turn is gone, so the lock must refuse as unknown.
        assert(
          r.status === 409 && r.code === "unknown_turn",
          "erased-turn-cannot-lock",
          `${action.chatId}: ${r.code}`,
        );
        return;
      }
      if (r.status === 200) {
        assert(
          turn?.ok === true && turn.priced && action.variant === "canonical",
          "route-lock-only-canonical",
          action.chatId,
        );
        return;
      }
      if (turn?.ok && turn.priced && action.variant === "canonical") {
        assert(false, "canonical-route-lock-proposes", `${action.chatId}: ${r.code}`);
      }
      if (turn?.ok && turn.priced && action.variant === "drifted") {
        assert(r.code === "price_mismatch", "drifted-route-lock-refused", String(r.code));
      }
      return;
    }
    const r = reply as RouteReply;
    if (r.status === 200 && r.reference) {
      const prior = w.state.boundRef[action.decisionId];
      if (prior) {
        assert(prior === r.reference, "double-confirm-same-reference", action.decisionId);
      } else {
        w.state.boundRef[action.decisionId] = r.reference;
      }
    }
  },
  check(w) {
    const snap = w.snapshots.route;
    expect(snap.lockEvents, "lock-event-pairing").toEqual(snap.pending.length);
    for (const turn of snap.turns) {
      if (turn.aborted) {
        assert(!turn.ok, "cut-stream-never-verifies", turn.turnId);
      }
    }
    for (const pending of snap.pending) {
      const turn = snap.turns.find((t) => t.turnId === pending.turnId);
      assert(turn?.ok === true, "locks-only-from-verified-turn", String(pending.turnId));
    }
    for (const chatId of w.state.erasedChats) {
      const journal = snap.journals.find((j) => j.chatId === chatId);
      if (journal) {
        expect(journal.streamExists, "erased-chat-journal-gone").toEqual(false);
      }
    }
  },
});
