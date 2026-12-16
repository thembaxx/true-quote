// Exported values nobody outside their own file mentions, enforced: a new
// dead export fails until it is used, deleted, or recorded in the baseline
// with a reason. Types are out of scope (a result interface is part of a
// module's contract even when only its own file names it). Run with
// `pnpm check:dead-exports` (part of `pnpm check`). No build, no network.
//
// The baseline (scripts/dead-exports-baseline.json) is the existing debt,
// not an allowance for new debt: an entry that starts being used is
// reported so it can be removed, and a new unused export is a failure.

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const BASELINE = path.join(here, "dead-exports-baseline.json");

// `pattern` picks the files that define exports (TS under src); the same
// walk with a wider pattern finds every file that can consume one
// (scripts and several test suites are plain JS).
function walk(dir, pattern = /\.(ts|tsx)$/, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, pattern, out);
    else if (pattern.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

const rel = (file) => path.relative(ROOT, file).replaceAll("\\", "/");

/** Every file whose text can use an export: app code, tests and scripts. */
const ANY_CODE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;
const consumers = [
  ...walk(path.join(ROOT, "src"), ANY_CODE),
  ...walk(path.join(ROOT, "tests"), ANY_CODE),
  ...walk(path.join(ROOT, "scripts"), ANY_CODE),
].map((file) => ({ file, text: readFileSync(file, "utf8") }));

const EXPORT = /export\s+(?:async\s+)?(?:function|const|class|let)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_TYPE = /export\s+(?:type|interface|enum)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST = /export\s*\{([^}]+)\}/g;

function exportedValues(source) {
  const names = new Set();
  for (const match of source.matchAll(EXPORT)) names.add(match[1]);
  for (const match of source.matchAll(EXPORT_TYPE)) names.delete(match[1]);
  for (const match of source.matchAll(EXPORT_LIST)) {
    for (const part of match[1].split(",")) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop();
      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) names.add(name);
    }
  }
  return [...names];
}

const word = (name) => new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`);

export async function run() {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));
  const known = new Set(baseline.dead.map((entry) => `${entry.name}:${entry.file}`));
  const problems = [];
  const found = [];
  let total = 0;

  for (const { file, text } of consumers) {
    if (!file.startsWith(path.join(ROOT, "src"))) continue;
    for (const name of exportedValues(text)) {
      total += 1;
      const pattern = word(name);
      const internal = (text.match(new RegExp(pattern.source, "g")) ?? []).length;
      const external = consumers.some(
        (consumer) => consumer.file !== file && pattern.test(consumer.text),
      );
      // One occurrence is the export itself; anything more means the file
      // uses it, but an export only its own file uses is still dead API.
      if (external || internal > 1) continue;
      const key = `${name}:${rel(file)}`;
      found.push(key);
      if (!known.has(key)) problems.push(`new dead export: ${name} in ${rel(file)}`);
    }
  }

  for (const entry of baseline.dead) {
    if (!found.includes(`${entry.name}:${entry.file}`)) {
      problems.push(`baseline entry now used or gone: ${entry.name} in ${entry.file} (remove it)`);
    }
  }

  console.log("dead export check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(
    `\n${total} exported values scanned, ${baseline.dead.length} known, ${problems.length} failing`,
  );
  return { failed: problems.length, total: total + baseline.dead.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
