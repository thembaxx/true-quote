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
import vm from "node:vm";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, "..");
const STATIC = path.join(ROOT, ".next", "static");
const BUDGETS = path.join(here, "bundle-budget.json");

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function normaliseChunk(file) {
  return file.replace(/^\/_next\//, "").replaceAll("\\", "/");
}

/**
 * Initial client chunks for one App Router page, read from the client
 * reference manifest Next writes at build time. Evaluating it in a bare vm
 * context captures the mapping without loading any app code.
 */
function routeChunkFiles(manifestFile, rootFiles) {
  const code = readFileSync(manifestFile, "utf8");
  const context = { globalThis: {} };
  context.globalThis = context;
  vm.runInNewContext(code, context);
  const manifest = context.__RSC_MANIFEST ?? context.globalThis.__RSC_MANIFEST;
  const entries = Object.values(manifest ?? {});
  if (entries.length === 0) throw new Error(`empty client reference manifest: ${manifestFile}`);
  const files = new Set(rootFiles.map(normaliseChunk));
  for (const entry of entries) {
    for (const list of Object.values(entry.entryJSFiles ?? {})) {
      for (const file of list) files.add(normaliseChunk(file));
    }
    for (const list of Object.values(entry.entryCSSFiles ?? {})) {
      for (const item of list)
        files.add(normaliseChunk(typeof item === "string" ? item : item.path));
    }
    for (const clientModule of Object.values(entry.clientModules ?? {})) {
      for (const file of clientModule.chunks ?? []) files.add(normaliseChunk(file));
    }
  }
  return [...files];
}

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

  const routeReports = [];
  const routeBudgets = Object.entries(budgets.routes ?? {});
  if (routeBudgets.length > 0) {
    const buildManifest = readJson(path.join(ROOT, ".next", "build-manifest.json"));
    const rootFiles = [
      ...(buildManifest.rootMainFiles ?? []),
      ...(buildManifest.polyfillFiles ?? []),
    ];
    for (const [route, config] of routeBudgets) {
      try {
        const chunkFiles = routeChunkFiles(path.join(ROOT, config.manifest), rootFiles);
        let bytes = 0;
        const missing = [];
        for (const file of chunkFiles) {
          try {
            bytes += gzipSync(readFileSync(path.join(ROOT, ".next", file))).length;
          } catch {
            missing.push(file);
          }
        }
        if (missing.length > 0) {
          problems.push(`${route} route chunks missing from .next: ${missing.join(", ")}`);
        }
        if (kb(bytes) > config.gzipKb) {
          problems.push(`${route} initial route ${kb(bytes)}KB exceeds ${config.gzipKb}KB`);
        }
        routeReports.push(
          `  ${String(kb(bytes)).padStart(7)}KB  ${route} (${chunkFiles.length} initial chunks, ${config.gzipKb}KB budget)`,
        );
      } catch (error) {
        problems.push(`${route} route manifest unreadable: ${error.message}`);
      }
    }
  }

  console.log("bundle budget check");
  for (const row of rows.slice(0, budgets.reportTop ?? 5)) {
    console.log(`  ${String(kb(row.gzip)).padStart(7)}KB  ${row.file}`);
  }
  if (routeReports.length > 0) {
    console.log("  initial client chunks per route");
    for (const line of routeReports) console.log(line);
  }
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  const fontBudget =
    budgets.fontGzipKb === undefined ? "" : ` of ${budgets.fontGzipKb}KB font budget`;
  console.log(
    `\n${rows.length} files, ${kb(total)}KB gzip of ${budgets.totalGzipKb}KB budget, largest ${kb(largest.gzip)}KB of ${budgets.largestChunkGzipKb}KB, fonts ${kb(fontTotal)}KB${fontBudget}`,
  );
  return {
    failed: problems.length,
    total: (budgets.fontGzipKb === undefined ? 2 : 3) + routeBudgets.length,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
