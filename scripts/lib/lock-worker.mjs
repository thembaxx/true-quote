// Cross-process lock worker for `pnpm load:test --lock-test` (plan 037
// Option B bet). One mode per process invocation, all sharing the DATA_DIR
// the parent passes in env:
//
//   seed     execute a real medical search, journal its grounding rows as
//            an ok turn, propose a decision, print the ids as JSON.
//   race     wait for the parent's go-file, then confirm the seeded
//            decision. Two racers run as separate OS processes.
//   inspect  print bound-decision and bind-event counts for the seed ids.
//
// This proves the SQLite cross-process confirm lock on ONE host (WAL +
// BEGIN IMMEDIATE). It does not prove multi-instance serving, which the
// single-file store cannot do by construction (plan 014).

import "./alias-hooks.mjs";

const mode = process.argv[2];
const { tools } = await import("../../src/lib/tools.ts");
const { readGrounding } = await import("../../src/lib/verify/grounding.ts");
const { insertTurn } = await import("../../src/lib/runs.ts");
const { store } = await import("../../src/lib/db.ts");
const { proposeDecision, confirmDecision } = await import("../../src/lib/decisions.ts");

function out(value) {
  console.log(JSON.stringify(value));
}

if (mode === "seed") {
  const turnId = process.env.LOCK_TURN_ID;
  const chatId = process.env.LOCK_CHAT_ID;
  if (!turnId || !chatId) {
    console.error("seed needs LOCK_TURN_ID and LOCK_CHAT_ID");
    process.exit(2);
  }
  const output = await tools.searchMedicalPlans.execute(
    { children: 2, adults: 2, childAges: [7, 9] },
    { toolCallId: "lock-seed", messages: [] },
  );
  const rows = [...readGrounding([{ type: "tool-searchMedicalPlans", output }]).rows.values()];
  const row = rows[0];
  if (!row) {
    console.error("seed search returned no grounding rows");
    process.exit(2);
  }
  insertTurn(store(), {
    turnId,
    chatId,
    at: Date.now(),
    ok: true,
    figures: rows.length,
    traced: rows.length,
    calls: 1,
    errorCount: 0,
    rows,
    path: "deterministic",
    category: "medical",
  });
  const quote = {
    productId: row.productId,
    category: row.category ?? "medical",
    provider: row.provider,
    name: row.name,
    monthlyZar: row.monthlyZar,
  };
  const proposed = await proposeDecision({ chatId, turnId, quote });
  out({ proposed, turnId, chatId, quote });
} else if (mode === "race") {
  const decisionId = process.env.LOCK_DECISION_ID;
  const readyFile = process.env.LOCK_READY_FILE;
  const goFile = process.env.LOCK_GO_FILE;
  if (!decisionId || !readyFile || !goFile) {
    console.error("race needs LOCK_DECISION_ID, LOCK_READY_FILE and LOCK_GO_FILE");
    process.exit(2);
  }
  const { writeFileSync, existsSync } = await import("node:fs");
  writeFileSync(readyFile, String(process.pid));
  const deadline = Date.now() + 30000;
  while (!existsSync(goFile)) {
    if (Date.now() > deadline) {
      out({ status: "timeout_waiting_for_go" });
      process.exit(2);
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  const confirmed = await confirmDecision({ decisionId, consent: true });
  out({ confirmed });
} else if (mode === "inspect") {
  const decisionId = process.env.LOCK_DECISION_ID;
  const db = store();
  const decisionRows = db
    .prepare("SELECT body FROM decisions")
    .all()
    .map((r) => JSON.parse(r.body));
  const eventRows = db
    .prepare("SELECT body FROM events")
    .all()
    .map((r) => JSON.parse(r.body));
  out({
    boundForDecision: decisionRows.filter((row) => row.type === "bound" && row.id === decisionId)
      .length,
    bindEvents: eventRows.filter(
      (row) => row.name === "bind_cover" && row.decisionId === decisionId,
    ).length,
    references: decisionRows
      .filter((row) => row.type === "bound" && row.id === decisionId)
      .map((row) => row.reference),
  });
} else {
  console.error(`unknown lock-worker mode: ${mode ?? "(none)"}`);
  process.exit(2);
}
