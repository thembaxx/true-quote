// Per-category kill switches and rolling revert auto-pause (plan 037,
// "Shipping safely" items 1-2), plus the post-builder-primacy segmentation
// of the signals. Pure logic only: env parsing, window verdicts, surfaces.

import { describe, expect, it } from "vitest";
import {
  modelSurfaceFor,
  parseAdaptiveGpView,
  gpPilotEnabled,
  parseBuilderOnlyCategories,
  parsePausedCategories,
  parseRevertPauseRate,
  parseRevertPauseWindow,
  rollingRevertVerdict,
} from "@/lib/kill-switch";
import {
  BUILDER_PRIMACY_CUTOFF_MS,
  rollingRevertRate,
  summariseSince,
  type AppEvent,
} from "@/lib/events";
import { resolveRenderedSpec } from "@/lib/deterministic-spec";
import { verifySpec } from "@/lib/verify/grounding";
import { tools } from "@/lib/tools";

const turn = (turnOk: boolean) => ({ turnOk });
const turnEvent = (at: number, turnOk: boolean, category?: string): AppEvent => ({
  id: `t-${at}-${category ?? ""}-${turnOk}`,
  name: "turn_end",
  at,
  turnOk,
  category,
});

describe("kill-switch env parsing", () => {
  it("parses a comma-separated category list and drops unknown names", () => {
    expect([...parsePausedCategories({ PAUSED_CATEGORIES: "medical, credit" } as never)]).toEqual([
      "medical",
      "credit",
    ]);
    expect([...parsePausedCategories({ PAUSED_CATEGORIES: "medical,banana," } as never)]).toEqual([
      "medical",
    ]);
    expect([...parsePausedCategories({} as never)]).toEqual([]);
    expect([
      ...parseBuilderOnlyCategories({ BUILDER_ONLY_CATEGORIES: "INSURANCE" } as never),
    ]).toEqual(["insurance"]);
  });

  it("bounds the revert window and rate, defaulting to 100 turns at 5%", () => {
    expect(parseRevertPauseWindow({} as never)).toBe(100);
    expect(parseRevertPauseWindow({ REVERT_PAUSE_WINDOW: "50" } as never)).toBe(50);
    expect(parseRevertPauseWindow({ REVERT_PAUSE_WINDOW: "0" } as never)).toBe(100);
    expect(parseRevertPauseWindow({ REVERT_PAUSE_WINDOW: "99999" } as never)).toBe(1000);
    expect(parseRevertPauseRate({} as never)).toBeCloseTo(0.05);
    expect(parseRevertPauseRate({ REVERT_PAUSE_RATE: "0.2" } as never)).toBeCloseTo(0.2);
    expect(parseRevertPauseRate({ REVERT_PAUSE_RATE: "0" } as never)).toBeCloseTo(0.05);
    expect(parseRevertPauseRate({ REVERT_PAUSE_RATE: "2" } as never)).toBeCloseTo(0.05);
  });
});

describe("rolling revert verdict", () => {
  it("never breaches on a partial window", () => {
    const verdict = rollingRevertVerdict([turn(false), turn(false)], 100, 0.05);
    expect(verdict.breached).toBe(false);
    expect(verdict.rate).toBeNull();
  });

  it("breaches only when the full window exceeds the threshold", () => {
    const calm = Array.from({ length: 100 }, () => turn(true));
    calm[0] = turn(false);
    calm[1] = turn(false);
    calm[2] = turn(false);
    calm[3] = turn(false);
    expect(rollingRevertVerdict(calm, 100, 0.05).breached).toBe(false); // 4% stays under

    const bad = Array.from({ length: 100 }, () => turn(true));
    for (let i = 0; i < 6; i += 1) bad[i] = turn(false);
    const verdict = rollingRevertVerdict(bad, 100, 0.05);
    expect(verdict.breached).toBe(true);
    expect(verdict.rate).toBeCloseTo(0.06);
  });

  it("slides: aged-out failures stop counting once out of the last window", () => {
    const turns = [
      ...Array.from({ length: 50 }, () => turn(false)),
      ...Array.from({ length: 100 }, () => turn(true)),
    ];
    expect(rollingRevertVerdict(turns, 100, 0.05).breached).toBe(false);
  });
});

describe("model surface selection", () => {
  it("paused wins, then builder-only, then the journal breach, then model", () => {
    const paused = new Set(["medical"] as const);
    const builderOnly = new Set(["credit"] as const);
    expect(modelSurfaceFor("medical", { paused, builderOnly, journalBreached: true })).toBe(
      "paused",
    );
    expect(modelSurfaceFor("credit", { paused, builderOnly })).toBe("builder-only");
    expect(modelSurfaceFor("insurance", { journalBreached: true })).toBe("builder-only");
    expect(modelSurfaceFor("insurance", {})).toBe("model");
  });
});

describe("builder-only spec resolution (CodeRabbit findings)", () => {
  const modelSpec = {
    root: "main",
    elements: { main: { type: "MedicalAidCard", props: { title: "Model composed" } } },
  } as unknown as Parameters<typeof resolveRenderedSpec>[0];

  it("never falls back to the model spec when nothing built", () => {
    expect(resolveRenderedSpec(modelSpec, [], { builderOnly: true })).toBeNull();
    // Without the switch the model spec still stands (existing behaviour).
    expect(resolveRenderedSpec(modelSpec, [])).toBe(modelSpec);
  });

  it("returns the built spec ungrafted under builder-only", async () => {
    const output = await tools.searchMedicalPlans.execute(
      { children: 2, adults: 2, childAges: [7, 9] },
      { toolCallId: "ks-1", messages: [], context: {} as never },
    );
    const parts = [{ type: "tool-searchMedicalPlans", output }];
    const built = resolveRenderedSpec(null, parts);
    expect(built).not.toBeNull();

    const withExtra = structuredClone(built!) as unknown as NonNullable<typeof modelSpec>;
    (withExtra.elements as Record<string, unknown>).extra = {
      type: "CompareTableCard",
      props: {},
    };
    const resolved = resolveRenderedSpec(withExtra, parts, { builderOnly: true });
    expect(resolved).not.toBeNull();
    expect(verifySpec(resolved!, parts).ok).toBe(true);
    const types = Object.values(resolved!.elements as Record<string, { type?: unknown }>).map(
      (el) => el.type,
    );
    expect(types).not.toContain("CompareTableCard");
  });
});

describe("signals segmentation and rolling rate", () => {
  const events: AppEvent[] = [
    turnEvent(BUILDER_PRIMACY_CUTOFF_MS - 1000, false, "medical"),
    turnEvent(BUILDER_PRIMACY_CUTOFF_MS + 1000, true, "medical"),
    turnEvent(BUILDER_PRIMACY_CUTOFF_MS + 2000, false, "credit"),
  ];

  it("summarises only the post-cutoff segment on request", () => {
    const since = summariseSince(events, BUILDER_PRIMACY_CUTOFF_MS);
    expect(since.turns).toBe(2);
    expect(since.unverifiedTurns).toBe(1);
    expect(since.revertRate).toBeCloseTo(0.5);
  });

  it("reports a rolling rate only on a full window, per category when asked", () => {
    expect(rollingRevertRate(events, { window: 2 }).rate).toBeCloseTo(0.5);
    expect(rollingRevertRate(events, { window: 3, category: "medical" }).rate).toBeNull();
    expect(rollingRevertRate(events, { window: 1, category: "credit" }).rate).toBe(1);
  });
});

describe("adaptive GP view flag", () => {
  it("excludes all chats at zero and rejects invalid percentages", () => {
    expect(gpPilotEnabled("a", "0")).toBe(false);
    expect(gpPilotEnabled("a", "101")).toBe(false);
  });
  it("requires an explicit opt-in", () => {
    expect(parseAdaptiveGpView("typo")).toBe(false);
    expect(parseAdaptiveGpView("")).toBe(false);
    expect(parseAdaptiveGpView("1")).toBe(true);
    expect(parseAdaptiveGpView("0")).toBe(false);
    expect(parseAdaptiveGpView("false")).toBe(false);
    expect(parseAdaptiveGpView(" OFF ")).toBe(false);
  });
});
