// Keeps the shipped client bundle inside a budget: total gzipped JS and CSS
// under .next/static, the largest single chunk, and (when budgeted) the
// self-hosted fonts. A 71KB vendored file that nothing imports still ships
// once it is in the tree; this is the check that notices. Run with
// `pnpm check:bundle` or `pnpm perf:ui` after a build (not part of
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
    else if (/\.(js|css|woff2?|ttf|otf)$/.test(entry.name)) out.push(full);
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
    .map((file) => {
      const kind = /\.(woff2?|ttf|otf)$/.test(file) ? "font" : /\.css$/.test(file) ? "css" : "js";
      return {
        file: path.relative(ROOT, file).replaceAll("\\", "/"),
        kind,
        gzip: gzipSync(readFileSync(file)).length,
      };
    })
    .sort((a, b) => b.gzip - a.gzip);
  const codeRows = rows.filter((row) => row.kind !== "font");
  const fontRows = rows.filter((row) => row.kind === "font");
  const total = codeRows.reduce((sum, row) => sum + row.gzip, 0);
  const fontTotal = fontRows.reduce((sum, row) => sum + row.gzip, 0);
  const largest = codeRows[0];

  const problems = [];
  if (kb(total) > budgets.totalGzipKb) {
    problems.push(`total ${kb(total)}KB exceeds ${budgets.totalGzipKb}KB`);
  }
  if (kb(largest.gzip) > budgets.largestChunkGzipKb) {
    problems.push(
      `largest chunk ${largest.file} at ${kb(largest.gzip)}KB exceeds ${budgets.largestChunkGzipKb}KB`,
    );
  }
  if (budgets.fontGzipKb !== undefined && kb(fontTotal) > budgets.fontGzipKb) {
    problems.push(`fonts ${kb(fontTotal)}KB exceed ${budgets.fontGzipKb}KB`);
  }

  console.log("bundle budget check");
  for (const row of rows.slice(0, budgets.reportTop ?? 5)) {
    console.log(`  ${String(kb(row.gzip)).padStart(7)}KB  ${row.file}`);
  }
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  const fontBudget =
    budgets.fontGzipKb === undefined ? "" : ` of ${budgets.fontGzipKb}KB font budget`;
  console.log(
    `\n${rows.length} files, ${kb(total)}KB gzip of ${budgets.totalGzipKb}KB budget, largest ${kb(largest.gzip)}KB of ${budgets.largestChunkGzipKb}KB, fonts ${kb(fontTotal)}KB${fontBudget}`,
  );
  return { failed: problems.length, total: budgets.fontGzipKb === undefined ? 2 : 3 };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
