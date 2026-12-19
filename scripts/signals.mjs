// Prints the three signals the plan is judged on, from the local event log.
// Run with `pnpm signals`, or `pnpm signals --reset` to clear it.

import "./lib/alias-hooks.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { BUILDER_PRIMACY_CUTOFF_MS, rollingRevertRate, summarise, summariseSince } =
  await import("../src/lib/events.ts");
const { clearEvents, readEvents } = await import("../src/lib/event-store.ts");
const { dataDir } = await import("../src/lib/data-dir.ts");

const pct = (value) => `${(value * 100).toFixed(1)}%`;
const duration = (ms) =>
  ms === null
    ? "not measured yet"
    : ms < 1000
      ? `${Math.round(ms)}ms`
      : `${(ms / 1000).toFixed(1)}s`;

export async function run() {
  if (process.argv.includes("--reset")) {
    await clearEvents();
    console.log("signals log cleared");
    return { failed: 0, total: 0 };
  }

  const events = await readEvents();
  const signals = summarise(events);

  console.log(`signals from ${join(dataDir(), "truequote.db")}`);

  if (signals.turns === 0) {
    console.log("  No turns recorded yet. Ask one question in the app, then run pnpm signals.");
    return { failed: 0, total: 0 };
  }

  console.log(
    `  revert rate         ${pct(signals.revertRate)}  (${signals.unverifiedTurns} of ${signals.turns} turns failed the rate table check)`,
  );
  console.log(
    `  time to decision    ${duration(signals.medianDecisionMs)}  (median from evidence to locked quote, ${signals.locks} locks)`,
  );
  console.log(
    `  kill rate           ${pct(signals.killRate)}  (${signals.unverifiedTurns} failed turns, ${signals.locksFromUnverifiedTurns} locks taken from them)`,
  );
  console.log(
    `  locks ${signals.locks}  binds ${signals.binds}  unverified turns ${signals.unverifiedTurns}`,
  );

  // Post-builder-primacy segment (plan 037 Stream B.2): the blended rate
  // above mixes pre- and post-fix turns, so manage to this one.
  const since = summariseSince(events, BUILDER_PRIMACY_CUTOFF_MS);
  if (since.turns > 0) {
    console.log(
      `  since 2026-12-09    revert rate ${pct(since.revertRate)}  (${since.unverifiedTurns} of ${since.turns} turns)`,
    );
  } else {
    console.log("  since 2026-12-09    no turns recorded yet");
  }

  const rolling = rollingRevertRate(events);
  if (rolling.rate === null) {
    console.log(
      `  rolling ${rolling.windowTurns}/100 turns  window not full yet (${rolling.unverifiedTurns} unverified)`,
    );
  } else {
    console.log(
      `  rolling last 100    revert rate ${pct(rolling.rate)}  (${rolling.unverifiedTurns} of ${rolling.windowTurns} turns)`,
    );
  }

  // GP pilot telemetry: plan activations, journey stages and rerun outcomes.
  // Printed only once the pilot has recorded anything, so the default desk
  // output stays the three signals it was judged on.
  const gp = signals.gp;
  if (
    gp.plans +
      gp.journeysSubmitted +
      gp.journeysCompleted +
      gp.journeysSendFailed +
      gp.rerunsVerified +
      gp.rerunsRejected >
    0
  ) {
    console.log(
      `  gp pilot          ${gp.plans} plans, ${gp.gpActivations} pair activations  ` +
        `journeys ${gp.journeysSubmitted} submitted / ${gp.journeysCompleted} completed / ${gp.journeysSendFailed} send failed  ` +
        `reruns ${gp.rerunsVerified} verified / ${gp.rerunsRejected} rejected`,
    );
    console.log(
      `                    edit p95 ${duration(gp.editMsP95)} · run median ${duration(gp.runMsMedian)}`,
    );
  }

  return { failed: 0, total: 0 };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
