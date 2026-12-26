// STOP CHECK ablation for the Tru system prompt: does the "list the required
// inputs, mark each given or missing" scaffold in src/lib/system-prompt.ts
// earn its tokens, or does the deterministic turn gate (requirements.ts plus
// the route's THIS TURN instruction) already do that work? Anthropic's
// "Unhobbling agent harnesses" (2026-12-09) classes this as a verification
// ritual / reasoning scaffold: on their benchmark the equivalent ritual cost
// 23% more per ticket with no accuracy gain. Their numbers are not ours; this
// script measures ours before anything is deleted.
//
// Conditions, differing only in SYSTEM_RULES text:
//   A  full prompt, untouched (control)
//   B  STOP CHECK section removed (intro line through the ROUTING heading)
//   C  B plus the restated first bullet under INTAKE RULES removed
//      ("Before calling a tool, list the required inputs..."). C is the
//      candidate for deletion; B exists to show which removal did the work.
//
// Cases and scoring are the routing eval's (llm-routing-eval.mjs): tool
// choice only, one step, no production gate. That is deliberate: the gate
// forces toolChoice none on missing-details turns in production, so ablating
// without it measures what the prompt alone contributes. Two extra signals
// the routing eval does not report: numeric tool arguments that appear
// nowhere in the person's words (the invented-default failure STOP CHECK
// exists to prevent), and mean total tokens per call when the SDK reports
// usage.
//
// Pre-registered decision rule, written before any live run:
//   Delete STOP CHECK (land condition C) unless A beats C on tool-choice
//   hits in aggregate AND the margin comes from the must-call-none cases or
//   from invented numeric arguments. A tie, or a C win, deletes. A single
//   replicate never justifies keeping the scaffold. Apply the rule as
//   written after the live run; record the outcome in docs/harness-audit.md.
//
// Outcome (2026-12-09, live run, --reps 3, gemini-3.5-flash-lite):
//   A hits 45/51, must-call-none 3/9, invented 15, mean 6674 total tokens
//   B hits 43/50, must-call-none 2/9, invented 13, mean 6396 (1 API error)
//   C hits 43/49, must-call-none 2/8, invented 15, mean 6372 (2 API errors)
// Completed-run hit rates tie (A 88%, C 88%); priceable cases were perfect
// in A and C; the missing-details and hospital-network cases missed 3/3 in
// every condition (the production gate covers both); declined-details was
// perfect whenever a call completed. The raw hit margin is entirely error
// denominators, invented args tie, and C is cheaper, so the rule landed C:
// SYSTEM_RULES is now condition C. fullRules() below reconstructs the
// former control from the archived text, keeping this script runnable as a
// regression check on the ablated prompt.
//
// Run dry (no model calls, no key needed):
//   pnpm eval:stop-check:dry
// Run live (needs GOOGLE_GENERATIVE_AI_API_KEY from .env.local):
//   pnpm eval:stop-check [--reps N]
// This is a report, not a gate: it exits 0 unless a condition cannot be
// built. It is deliberately not part of `pnpm check` (it spends model calls).

import "./lib/alias-hooks.mjs";
import { CASES, hits } from "./llm-routing-eval.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const { SYSTEM_RULES } = await import("../src/lib/system-prompt.ts");
const { tools } = await import("../src/lib/tools.ts");
const { modelIdsFromEnv, routingOptions } = await import("../src/lib/model-fallback.ts");

const STOP_CHECK_HEADING = "STOP CHECK BEFORE ANY TOOL";
const INTAKE_LIST_LINE =
  "- Before calling a tool, list the required inputs you still need. Count them; never guess one.\n";

/** The former STOP CHECK section, archived verbatim when condition C landed. */
const FORMER_STOP_CHECK = `STOP CHECK BEFORE ANY TOOL
- Read what the person actually wrote, and the Profile line if there is one. List the required inputs the tool needs and mark each as given or missing.
- If anything required is missing, you must not call a tool. Collect it first with the INTAKE RULES below.
- A product name, a budget, "my family", "my kids" or "my car" is not an age, a child count or a sum insured. Only an explicit number or date from the person or profile counts.
- A value the person already stated is given: copy it into the tool call exactly, and never ask for it again. "2 adults and 2 children in Gauteng" has given the adult count, the child count and the province.
- Never use a default, example or starter value (30, 40, 2 children, R350 000) as if the person gave it. Never fill a required tool parameter with a value you invented.
- Never invent a value for an unstated optional input either: omit childAges, ageYears and creditableCoverYears when they were not given, instead of filling them with plausible ages or years.
- A tool call with a guessed input is a wrong answer even if the cards look right.`;

/**
 * The former control prompt. Before condition C landed this was SYSTEM_RULES
 * itself; now the archived section and line are reinserted so conditions
 * A, B and C stay comparable against the current, ablated prompt.
 */
export function fullRules(rules) {
  let full = rules;
  if (!full.includes(STOP_CHECK_HEADING)) {
    if (!full.includes("\n\nROUTING\n"))
      throw new Error("ROUTING heading not found; cannot reconstruct the former control");
    full = full.replace("\n\nROUTING\n", `\n\n${FORMER_STOP_CHECK}\n\nROUTING\n`);
  }
  if (!full.includes(INTAKE_LIST_LINE)) {
    if (!full.includes("INTAKE RULES\n"))
      throw new Error("INTAKE RULES heading not found; cannot reconstruct the former control");
    full = full.replace("INTAKE RULES\n", `INTAKE RULES\n${INTAKE_LIST_LINE}`);
  }
  return full;
}

/** SYSTEM_RULES without the STOP CHECK section; throws if the section moved. */
export function withoutStopCheck(rules) {
  const start = rules.indexOf(STOP_CHECK_HEADING);
  const end = rules.indexOf("\nROUTING\n", start);
  if (start === -1 || end === -1)
    throw new Error(
      "STOP CHECK section not found in SYSTEM_RULES; update withoutStopCheck to the current layout",
    );
  return `${rules.slice(0, start).trimEnd()}\n\n${rules.slice(end + 1)}`;
}

/** Condition C: STOP CHECK gone, and its INTAKE RULES restatement gone too. */
export function ablatedRules(rules) {
  const withoutSection = withoutStopCheck(rules);
  if (!withoutSection.includes(INTAKE_LIST_LINE))
    throw new Error(
      "INTAKE RULES restatement not found; update ablatedRules to the current wording",
    );
  return withoutSection.replace(INTAKE_LIST_LINE, "");
}

function conditions() {
  const full = fullRules(SYSTEM_RULES);
  return [
    ["A full", full],
    ["B no STOP CHECK section", withoutStopCheck(full)],
    ["C ablated", ablatedRules(full)],
  ];
}

/** Digit strings a numeric argument may legitimately be copied from. */
function digitForms(text) {
  const forms = new Set();
  // An age list such as "5, 7 and 10" is three inputs, never 57 and 10.
  for (const match of text.matchAll(/\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+(?!\d)|\d+/g))
    forms.add(match[0].replace(/[\s,]/g, ""));
  for (const match of text.matchAll(/(\d[\d\s,]*)\s*(million|billion)/gi)) {
    const base = Number(match[1].replace(/[\s,]/g, ""));
    forms.add(String(base * (match[2].toLowerCase() === "billion" ? 1e9 : 1e6)));
  }
  return forms;
}

/** Numeric tool arguments that appear nowhere in the person's words. */
function inventedArgs(toolCalls, text) {
  const forms = digitForms(text);
  const flags = [];
  const visit = (value, path) => {
    if (typeof value === "number") {
      if (!path.endsWith("limit") && !forms.has(String(value))) flags.push(`${path}=${value}`);
    } else if (value && typeof value === "object") {
      for (const [key, nested] of Object.entries(value)) visit(nested, `${path}.${key}`);
    }
  };
  for (const call of toolCalls) visit(call.input ?? {}, call.toolName);
  return flags;
}

async function modelCall(text, modelId, system) {
  const [{ generateText, stepCountIs }, { google }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/google"),
  ]);
  const result = await generateText({
    model: google(modelId),
    ...routingOptions(modelId),
    abortSignal: AbortSignal.timeout(30_000),
    system,
    messages: [{ role: "user", content: text }],
    tools,
    stopWhen: stepCountIs(1),
  });
  return {
    calls: result.toolCalls,
    totalTokens: result.usage?.totalTokens ?? null,
  };
}

function describeConditions(rows) {
  for (const [name, prompt] of rows) console.log(`  ${name.padEnd(28)} ${prompt.length} chars`);
  const removed = rows[0][1].length - rows[2][1].length;
  console.log(
    `  condition C removes ${removed} chars (${rows[0][1].length} -> ${rows[2][1].length})`,
  );
}

function selfCheck(rows) {
  const problems = [];
  const forms = digitForms("Ages 5, 7 and 10, income R45 000, cover R1 million");
  if (forms.has("57") || ["5", "7", "10", "45000", "1000000"].some((n) => !forms.has(n)))
    problems.push("numeric evidence confused separate ages with a grouped amount");
  const [a, b, c] = rows.map(([, prompt]) => prompt);
  if (!a.includes(STOP_CHECK_HEADING)) problems.push("A lost the STOP CHECK heading");
  if (b.includes(STOP_CHECK_HEADING)) problems.push("B still has the STOP CHECK heading");
  if (c.includes(STOP_CHECK_HEADING)) problems.push("C still has the STOP CHECK heading");
  if (c.includes(INTAKE_LIST_LINE)) problems.push("C still has the INTAKE restatement");
  if (!(c.length < b.length && b.length <= a.length))
    problems.push("condition lengths are not A >= B > C");
  for (const prompt of [a, b, c])
    if (!prompt.includes("\nROUTING\n") || !prompt.includes("DATA RULES"))
      problems.push("a condition lost ROUTING or DATA RULES");
  return problems;
}

export async function run({ reps = 1, dryRun = false } = {}) {
  const rows = conditions();
  const problems = selfCheck(rows);

  console.log("STOP CHECK ablation");
  console.log("");
  console.log("conditions (prompt characters, full SYSTEM_RULES as control):");
  describeConditions(rows);
  if (problems.length) {
    for (const problem of problems) console.log(`  FAIL  ${problem}`);
    return { failed: problems.length, total: problems.length };
  }
  console.log("  self-check: conditions build as specified");

  const mustNone = CASES.filter((test) => test.accept.length === 0).length;
  console.log("");
  console.log(
    `${CASES.length} cases from the routing eval (${mustNone} must-call-none), ${reps} replicate(s) each.`,
  );
  console.log(
    "rule: land condition C unless A beats it on hits via the must-call-none cases or invented args.",
  );

  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (dryRun || !key) {
    console.log("");
    console.log(
      dryRun
        ? "dry run: no model calls made. Live run: pnpm eval:stop-check"
        : "no GOOGLE_GENERATIVE_AI_API_KEY: live half skipped, nothing measured",
    );
    return { failed: 0, total: CASES.length };
  }

  const modelId = modelIdsFromEnv().primary;
  console.log(`model ${modelId}`);
  const summary = [];
  // Use the same request spacing as the standalone routing suite. Bursts
  // otherwise push the later conditions into the provider's minute limit.
  let nextCall = 0;
  for (const [name, prompt] of rows) {
    let hitCount = 0;
    let runCount = 0;
    let noneHits = 0;
    let noneRun = 0;
    let invented = 0;
    let tokens = 0;
    let tokenRuns = 0;
    const misses = [];
    for (const test of CASES) {
      for (let rep = 0; rep < reps; rep += 1) {
        let outcome;
        try {
          await delay(Math.max(0, nextCall - Date.now()));
          nextCall = Date.now() + 4500;
          outcome = await modelCall(test.text, modelId, prompt);
        } catch (error) {
          misses.push(
            `${test.text.slice(0, 40)} (error ${error?.statusCode ?? error?.name ?? "unknown"})`,
          );
          continue;
        }
        runCount += 1;
        const predicted = [...new Set(outcome.calls.map((call) => call.toolName))];
        const ok = hits(predicted, test.accept, test.requireAll);
        if (ok) hitCount += 1;
        else misses.push(`${test.text.slice(0, 40)} -> [${predicted.join(",")}]`);
        if (test.accept.length === 0) {
          noneRun += 1;
          if (ok) noneHits += 1;
        }
        const flags = inventedArgs(outcome.calls, test.text);
        invented += flags.length;
        if (flags.length) console.log(`  ungrounded numeric inputs: ${flags.join(", ")}`);
        if (outcome.totalTokens !== null) {
          tokens += outcome.totalTokens;
          tokenRuns += 1;
        }
      }
    }
    const meanTokens = tokenRuns ? Math.round(tokens / tokenRuns) : null;
    summary.push({ name, hitCount, runCount, noneHits, noneRun, invented, meanTokens });
    console.log("");
    console.log(
      `${name}: hits ${hitCount}/${runCount}  must-call-none ${noneHits}/${noneRun}  ` +
        `invented numeric args ${invented}  mean total tokens ${meanTokens ?? "n/a"}`,
    );
    for (const miss of misses) console.log(`  MISS  ${miss}`);
  }

  console.log("");
  console.log("verdict inputs (apply the pre-registered rule in the header):");
  for (const row of summary)
    console.log(
      `  ${row.name.padEnd(28)} hits ${row.hitCount}  must-call-none ${row.noneHits}/${row.noneRun}  invented ${row.invented}`,
    );
  // A and B are historical controls. Report their scores independently,
  // but fail an incomplete experiment or a regression in the shipped prompt.
  const planned = CASES.length * reps;
  const shipped = summary.at(-1);
  const errors = summary.reduce((sum, row) => sum + planned - row.runCount, 0);
  return {
    failed: errors + shipped.runCount - shipped.hitCount + shipped.invented,
    total: planned * rows.length,
  };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const args = process.argv.slice(2);
  const repsAt = args.indexOf("--reps");
  const reps = repsAt === -1 ? 1 : Number(args[repsAt + 1]);
  if (!Number.isInteger(reps) || reps < 1) {
    console.error("usage: node scripts/system-prompt-ablation.mjs [--dry-run] [--reps N]");
    process.exit(2);
  }
  const { failed } = await run({ reps, dryRun: args.includes("--dry-run") });
  process.exit(failed === 0 ? 0 : 1);
}
