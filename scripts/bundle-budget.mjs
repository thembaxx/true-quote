// Keeps the shipped client bundle inside a budget: total gzipped JS and CSS
// under .next/static, and the largest single chunk. A 71KB vendored file that
// nothing imports still ships once it is in the tree; this is the check that
// notices. Run with `pnpm check:bundle` after `pnpm build` (not part of
// `pnpm check`, which has no build). No network.
//
// Budgets live in scripts/bundle-budget.json. Raise one only with a reason
// in the same change: the number is the promise to the low-bandwidth reader.

import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const STATIC = path.join(ROOT, ".next", "static");
const BUDGETS = path.join(here, "bundle-budget.json");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;

export async function run() {
  const budgets = JSON.parse(readFileSync(BUDGETS, "utf8"));
  let files;
  try {
    files = walk(STATIC);
  } catch {
    console.log("bundle budget check: no .next/static, run `pnpm build` first");
    return { failed: 1, total: 1 };
  }
  const rows = files
    .map((file) => ({
      file: path.relative(ROOT, file).replaceAll("\\", "/"),
      gzip: gzipSync(readFileSync(file)).length,
    }))
    .sort((a, b) => b.gzip - a.gzip);
  const total = rows.reduce((sum, row) => sum + row.gzip, 0);
  const largest = rows[0];

  const problems = [];
  if (kb(total) > budgets.totalGzipKb) {
    problems.push(`total ${kb(total)}KB exceeds ${budgets.totalGzipKb}KB`);
  }
  if (kb(largest.gzip) > budgets.largestChunkGzipKb) {
    problems.push(
      `largest chunk ${largest.file} at ${kb(largest.gzip)}KB exceeds ${budgets.largestChunkGzipKb}KB`,
    );
  }

  console.log("bundle budget check");
  for (const row of rows.slice(0, budgets.reportTop ?? 5)) {
    console.log(`  ${String(kb(row.gzip)).padStart(7)}KB  ${row.file}`);
  }
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(
    `\n${rows.length} files, ${kb(total)}KB gzip of ${budgets.totalGzipKb}KB budget, largest ${kb(largest.gzip)}KB of ${budgets.largestChunkGzipKb}KB`,
  );
  return { failed: problems.length, total: 2 };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
