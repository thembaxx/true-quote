// Expanded from a shrunk tear failure in tests/tear/decisions.tear.ts
// (test "decision-loop"): propose, advance past the decision window, then
// confirm. The steps below are inlined so no replay token is committed:
// tokens are opaque blobs that secret scanners flag as leaked credentials,
// and the expanded steps are the auditable record. If this regresses, the
// exploration models (`pnpm test:tear`) shrink a fresh failure to re-derive
// the scenario; expand it here the same way.
import { test } from "vitest";
import { dst, openTest } from "@anomaly/tear/dst";
import * as targetModule from "../tear/decisions.tear.ts";

test("decision-loop: confirm after the window expires", async () => {
  interface TearTestValue {
    kind?: unknown;
    id?: unknown;
    hosts?: Record<string, { clock?: unknown; scheduler?: unknown }>;
  }
  const targetTest = Object.values(targetModule as Record<string, unknown>).find(
    (value: unknown): value is TearTestValue =>
      value !== null &&
      typeof value === "object" &&
      (value as TearTestValue).kind === "tear-test" &&
      (value as TearTestValue).id === "decision-loop",
  );
  if (targetTest === undefined) {
    throw new Error("test decision-loop not found in ../tear/decisions.tear.ts");
  }
  const _ctrl = (process as unknown as Record<symbol, unknown>)[Symbol.for("@tear/host/dst/active-controller")] as {
    activeTest?: { runtime?: { uninstall?: () => void } };
    shm?: { writeMode?: (mode: number) => void };
  } | undefined;
  const _realTime = !Object.values(targetTest.hosts ?? {}).some((host) => host.clock === "virtual" || typeof host.scheduler === "function");
  dst.configure({ seed: 15489814676573263039n });
  if (_realTime) {
    _ctrl?.activeTest?.runtime?.uninstall();
    _ctrl?.shm?.writeMode(0);
  }
  const h = await openTest(targetTest);
  try {
    await h.act({ op: "propose", variant: "valid" }); // step 0
    await h.round([{ op: "advance", ms: 601000 }, { op: "confirm", decisionId: "00000000000100000000000000000001", pendingAt: 1768478400000, confirmNow: 1768478400000, consent: true }]); // step 1
  } finally {
    await h.close();
    if (_realTime) _ctrl?.shm?.writeMode(1);
  }
});
