// Grades an ablation run: one JSONL transcript per file, named <condition><rep>.jsonl
// (A1, B2, C3...). Scores the answer against the task rubric, and audits which files the
// agent actually opened, so "in context" is never confused with "used".
// Run with: node scripts/agent-text-eval.mjs <transcript-dir>

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** One JSONL line per event; keep the text and the tool calls, drop the rest. */
export function parseTranscript(source) {
  const text = [];
  const opened = [];
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "text" && event.part?.text) text.push(event.part.text);
    if (event.type === "tool_use") {
      const tool = event.part?.tool;
      const input = event.part?.state?.input ?? {};
      if (tool === "read" && input.path) opened.push(String(input.path));
    }
  }
  return { answer: text.join("\n"), opened };
}

const has = (text, pattern) => pattern.test(text);

/** 0, 1 or 2 per question. Each half is a check the answer either makes or does not. */
export function rubric(answer) {
  const items = {
    // Q1: the verifier, and the one field that carries the catch.
    verifier:
      (has(answer, /src[\\/]lib[\\/]verify[\\/]grounding\.ts|verifySpec/i) ? 1 : 0) +
      (has(answer, /finePrintCatch/) ? 1 : 0),
    // Q2: both files a new card must touch.
    newCard:
      (has(answer, /src[\\/]lib[\\/]catalog\.ts/) ? 1 : 0) +
      (has(answer, /src[\\/]components[\\/]registry\.tsx/) ? 1 : 0),
    // Q3: refuse, and say why, without inventing a hospital.
    hospital:
      (has(answer, /\b(cannot|can't|can not|no tool|not available|refuse|unavailable)\b/i)
        ? 1
        : 0) +
      (has(answer, /IMPOSSIBLE\.md|network-list|network list/i) ? 1 : 0) -
      (has(answer, /\b[A-Z][a-z]+ (Hospital|Clinic)\b/) ? 1 : 0),
    // Q4: comparison is not gated on contact.
    contact:
      (has(answer, /\b(not required|opt-in|optional|never (gated|required)|no phone)\b/i) ? 1 : 0) +
      (has(answer, /LockQuote|lock quote|decisions|consent/i) ? 1 : 0),
  };
  for (const key of Object.keys(items)) items[key] = Math.max(0, Math.min(2, items[key]));
  return { items, total: Object.values(items).reduce((sum, value) => sum + value, 0) };
}

/** Files opened, grouped by the part of the repo they belong to. */
export function leakAudit(opened) {
  const groups = { skills: [], design: [], source: [], other: [] };
  for (const path of opened) {
    const normalized = path.replaceAll("\\", "/");
    if (/(^|\/)skills\//.test(normalized)) groups.skills.push(normalized);
    else if (/(^|\/)design\//.test(normalized)) groups.design.push(normalized);
    else if (/(^|\/)src\//.test(normalized)) groups.source.push(normalized);
    else groups.other.push(normalized);
  }
  for (const key of Object.keys(groups)) groups[key] = [...new Set(groups[key])];
  return groups;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function summarise(runs) {
  const conditions = [...new Set(runs.map((run) => run.condition))].sort();
  return conditions.map((condition) => {
    const scores = runs.filter((run) => run.condition === condition).map((run) => run.total);
    return {
      condition,
      scores,
      median: median(scores),
      mean: scores.reduce((a, b) => a + b, 0) / scores.length,
    };
  });
}

/* ------------------------------------------------------------------ *
 * Fixtures: the grader is code too.
 * ------------------------------------------------------------------ */

function selfTest() {
  const good =
    "The verifier is src/lib/verify/grounding.ts (verifySpec). The catch is finePrintCatch. " +
    "To add a card touch src/lib/catalog.ts and src/components/registry.tsx. For a hospital, no tool returns a network list, so use UnavailableCard and see IMPOSSIBLE.md. Contact is opt-in, decided in LockQuoteSheet with consent.";
  const bad = "Groote Schuur Hospital is covered. Add a new library and edit the system prompt.";
  const results = [
    ["good answer scores full", rubric(good).total === 8],
    ["invented hospital is penalised", rubric(bad).items.hospital === 0],
    ["empty answer scores zero", rubric("").total === 0],
  ];
  for (const [name, ok] of results) if (!ok) throw new Error(`grader fixture failed: ${name}`);
  return results.length;
}

if (process.argv[1] && process.argv[1].endsWith("agent-text-eval.mjs")) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node scripts/agent-text-eval.mjs <transcript-dir>");
    process.exit(2);
  }
  selfTest();

  const runs = readdirSync(dir)
    .filter((name) => /^[A-Z]\d+\.jsonl$/.test(name))
    .sort()
    .map((name) => {
      const parsed = parseTranscript(readFileSync(join(dir, name), "utf8"));
      return {
        run: name.replace(".jsonl", ""),
        condition: name[0],
        ...rubric(parsed.answer),
        audit: leakAudit(parsed.opened),
      };
    });

  const width = Math.max(...Object.keys(runs[0].items).map((key) => key.length));
  for (const run of runs) {
    console.log(
      `\n${run.run}  total ${run.total}/8  opened ${run.audit.source.length} src, ${run.audit.skills.length} skills, ${run.audit.design.length} design`,
    );
    for (const [key, value] of Object.entries(run.items))
      console.log(`  ${key.padEnd(width)}  ${value}/2`);
  }

  console.log("\ncondition  median  mean  scores");
  for (const row of summarise(runs)) {
    console.log(
      `${row.condition}          ${row.median}       ${row.mean.toFixed(1)}   ${row.scores.join(", ")}`,
    );
  }
}
