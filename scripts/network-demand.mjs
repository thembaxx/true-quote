// Network demand counter (plan 037 network concierge bet, :100): counts
// journal turns classified as network questions, without storing or
// printing any question text.
//
// Classifier: networkQuestion() from src/lib/intake.ts, the same export the
// generate-ui route uses to gate a turn into the Hospital networks refusal
// card (src/lib/gate-card.ts). The app refusal exists; this script only
// measures whether stored turns contain such questions at all. It does not
// unblock IMPOSSIBLE.md #network-list: no hospital is named anywhere here.
//
// Verified storage shape, and the honest limit of this measurement:
// TurnRecord in the node:sqlite store (src/lib/runs.ts readTurnsFrom over
// src/lib/db.ts) carries turnId, chatId, at, ok, figures, traced, calls,
// errorCount, rows and aborted. It carries NO user question text: the
// latest user text is transient request input on the generate-ui route and
// is not journaled. This script therefore classifies, in memory only, any
// whitelisted user-text field if a stored turn row ever gains one
// (latestUserText, userText, prompt, text), and reports the count of turns
// that actually carried classifiable text. It deliberately does NOT
// classify assistant/evidence row text such as RateRow.finePrintCatch
// (which itself mentions network hospitals): that would fabricate a
// demand signal out of the app's own rate-table prose. When zero stored
// turns carry user text, the share is reported as n/a (indeterminate),
// never as 0%: absence of stored text is not evidence of absent demand.
//
// No question text is printed, stored or written by this script in any
// mode. Output is counts and a share only.
//
// Usage:
//   node scripts/network-demand.mjs [--json]
//
// Exit codes: 0 counted (including an honestly indeterminate result);
// 2 usage, or no journal/DB found at the resolved data directory.

import "./lib/alias-hooks.mjs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { dataDir } = await import("../src/lib/data-dir.ts");
const { store } = await import("../src/lib/db.ts");
const { readTurnsFrom } = await import("../src/lib/runs.ts");
const { networkQuestion } = await import("../src/lib/intake.ts");

// Only these field names may hold user question text, if a stored turn row
// ever gains one. Everything else on a TurnRecord is counts, ids or
// evidence rows and is never fed to the classifier.
const USER_TEXT_FIELDS = ["latestUserText", "userText", "prompt", "text"];

const USAGE = "usage: node scripts/network-demand.mjs [--json]";

function parseArgs(argv) {
  const args = { json: false, errors: [] };
  for (const arg of argv) {
    if (arg === "--json") args.json = true;
    else args.errors.push(`unknown argument: ${arg}`);
  }
  return args;
}

function storedUserText(turn) {
  for (const field of USER_TEXT_FIELDS) {
    const value = turn[field];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return null;
}

export async function run(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (args.errors.length > 0) {
    console.log(USAGE);
    for (const error of args.errors) console.log(`error: ${error}`);
    return { code: 2 };
  }

  const dir = dataDir();
  const dbPath = join(dir, "truequote.db");
  if (!existsSync(dbPath)) {
    console.log(
      `no journal/DB found: no store at ${dbPath}; run against the operator host with DATA_DIR set where the store lives`,
    );
    return { code: 2 };
  }

  const turns = readTurnsFrom(store());
  let withText = 0;
  let network = 0;
  let classified = 0;
  let networkByFlag = 0;
  for (const turn of turns) {
    // Boolean classification journalled at turn time (no question text is
    // stored): these turns are the measurable denominator going forward.
    if (typeof turn.network === "boolean") {
      classified += 1;
      if (turn.network) networkByFlag += 1;
      continue;
    }
    // Legacy rows: in memory only, candidate text is never logged or kept.
    const candidate = storedUserText(turn);
    if (candidate === null) continue;
    withText += 1;
    if (networkQuestion(candidate)) network += 1;
  }
  network += networkByFlag;

  const total = turns.length;
  const denominator = classified > 0 ? classified : withText;
  const share = denominator > 0 ? ((network / denominator) * 100).toFixed(1) : null;

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          store: dbPath,
          totalTurns: total,
          turnsWithStoredUserText: withText,
          turnsWithNetworkFlag: classified,
          networkQuestions: network,
          sharePercent: share === null ? null : Number(share),
          note:
            share === null
              ? "indeterminate: no turn carries a network classification yet; 0 network questions here is not evidence of no demand"
              : classified > 0
                ? "share is over turns carrying the boolean network classification"
                : "share is over turns carrying stored user text only",
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`network demand from ${dbPath}`);
    console.log(`total turns: ${total}`);
    console.log(`turns with stored user text: ${withText}`);
    console.log(`turns with network classification: ${classified}`);
    console.log(`network questions: ${network}`);
    if (share === null) {
      console.log(
        "share: n/a (indeterminate - no stored turn carries a network classification yet)",
      );
      console.log(
        "note: 0 network questions above means nothing was classifiable, not that demand is absent. The refusal card in the app is unchanged and IMPOSSIBLE.md #network-list stays blocked.",
      );
    } else {
      console.log(
        `share: ${share}% of ${classified > 0 ? "classified turns" : "turns with stored user text"}`,
      );
    }
  }
  return { code: 0, total, withText, network };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { code } = await run();
  process.exit(code);
}
