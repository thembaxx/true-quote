// Shared fixtures for the tear models (tests/tear/*.tear.ts).
//
// Tear explores interleavings the named vitest cases cannot enumerate, so the
// hosts here drive the real decisions/journal code against a throwaway
// DATA_DIR per trial: `store()` is a process singleton, so each trial closes
// it, points DATA_DIR at a fresh temp directory, and removes it on close.
// Clocks and ids are injected (DecisionDeps / RunJournalOptions.now) so a
// failure replay token reproduces the same trial on any machine.
// Run with `pnpm test:tear` (needs Bun on PATH).
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Spec } from "@json-render/core";

import { resetSpendGuardForTests } from "@/lib/spend-guard";
import { buildSpecFromToolParts } from "@/lib/deterministic-spec";
import { searchMedical } from "@/lib/engine/medical";
import { recordTurn, type RunChunk } from "@/lib/runs";

/** Fixed epoch for every model, so trials never depend on the wall-clock date. */
export const FIXED_NOW = Date.UTC(2026, 0, 15, 12, 0, 0);
export const CHAT = "tear-chat";

/** One trial's store: fresh DATA_DIR, closed SQLite handle, removed on close. */
export class TrialStore {
  dir = "";

  async open(prefix: string): Promise<void> {
    resetSpendGuardForTests();
    await mkdtemp(join(tmpdir(), prefix)).then((dir) => {
      this.dir = dir;
    });
    process.env.DATA_DIR = this.dir;
  }

  async close(): Promise<void> {
    resetSpendGuardForTests();
    if (this.dir) await rm(this.dir, { recursive: true, force: true });
    this.dir = "";
  }
}

/**
 * Deterministic hex ids: distinct per call, hex-only so references keep their
 * shape. The counter leads because referenceFor slices the first 12 chars —
 * a zero-padded counter would mint the same reference prefix on every call.
 */
export function makeIdgen(start = 0): () => string {
  let n = start;
  return () => {
    n += 1;
    const head = n.toString(16).padStart(12, "0");
    const tail = n.toString(16).padStart(20, "0");
    return head + tail;
  };
}

export const ROW = {
  productId: "check-plan",
  provider: "Check Scheme",
  name: "Check Plan",
  monthlyZar: 1234.56,
  finePrintCatch: "First year excludes one condition.",
  category: "medical" as const,
};

export const QUOTE = {
  productId: ROW.productId,
  category: ROW.category,
  provider: ROW.provider,
  name: ROW.name,
  monthlyZar: ROW.monthlyZar,
};

/** The two seeded turns the decision cases in tests/unit/decisions.test.js use. */
export async function seedTurns(now: number): Promise<void> {
  await recordTurn({
    turnId: "turn_ok",
    chatId: CHAT,
    at: now - 60_000,
    ok: true,
    figures: 4,
    traced: 4,
    calls: 2,
    errorCount: 0,
    rows: [ROW],
  });
  await recordTurn({
    turnId: "turn_bad",
    chatId: CHAT,
    at: now - 60_000,
    ok: false,
    figures: 4,
    traced: 3,
    calls: 2,
    errorCount: 1,
    rows: [ROW],
  });
}

/**
 * Fake-LLM boundary for the pipeline model: the SSE chunk sequence the
 * generate route tees into the journal. Tool output is the real engine's, so
 * the built spec and the recorded rows are the canonical figures.
 */
export function medicalToolOutput(): Record<string, unknown> {
  const { options } = searchMedical({ children: 1 });
  return { inputs: { children: 1 }, options };
}

export interface CanonicalRow {
  productId: string;
  provider: string;
  name: string;
  monthlyZar: number;
}

/** Cheapest medical option in the tool output: builder rank 1, canonical lock quote. */
export function canonicalRow(output: Record<string, unknown>): CanonicalRow {
  const options = output.options as Array<{
    planId: string;
    scheme: string;
    plan: string;
    monthlyPremiumZar: number;
  }>;
  const first = options[0];
  if (!first) throw new Error("medical tool output priced nothing");
  return {
    productId: first.planId,
    provider: first.scheme,
    name: first.plan,
    monthlyZar: first.monthlyPremiumZar,
  };
}

/** The server-built spec for a tool output, optionally with its hero price drifted. */
export function builtSpec(output: Record<string, unknown>, drift = false): Spec {
  const spec = buildSpecFromToolParts([{ type: "tool-searchMedicalPlans", output }]);
  if (!spec) throw new Error("builder priced nothing");
  if (!drift) return spec;
  const copy = structuredClone(spec) as unknown as {
    elements: Record<string, { type?: string; props?: Record<string, unknown> }>;
  };
  for (const element of Object.values(copy.elements)) {
    if (element.type === "MedicalAidCard" && typeof element.props?.monthlyZar === "number") {
      element.props.monthlyZar += 999;
      break;
    }
  }
  return copy as unknown as Spec;
}

/** Whole-spec patches as two journal chunks: root, then elements. */
export function specChunks(spec: Spec): RunChunk[] {
  return [
    {
      type: "data-spec",
      data: { type: "patch", patch: { op: "replace", path: "/root", value: spec.root } },
    },
    {
      type: "data-spec",
      data: {
        type: "patch",
        patch: { op: "replace", path: "/elements", value: spec.elements },
      },
    },
  ];
}
